const express = require('express');
const multer = require('multer');
const router = express.Router();
const audioService = require('../services/audioService');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const meilisearchService = require('../services/meilisearchService');
const { catalogQueue, indexingQueue, cartEnrichmentQueue } = require('../config/bullConfig');
const cartEnrichmentService = require('../services/cartEnrichmentService');
const axios = require('axios');
const taskService = require('../services/taskService');

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'audio/mpeg' || file.mimetype === 'audio/wav') {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only MP3 and WAV files are allowed.'));
    }
  },
});

function calculateCompleteness(items) {
  if (!items?.length) return 0;
  
  const matchedItems = items.filter(item => item.metadata.matching !== null);
  return (matchedItems.length / items.length) * 100;
}

/**
 * @swagger
 * /api/agent/audio/cart:
 *   post:
 *     security:
 *       - bearerAuth: []
 *     summary: Process audio file and convert it into structured commerce data
 *     tags: [Agent]
 *     consumes:
 *       - multipart/form-data
 *     parameters:
 *       - in: formData
 *         name: audio
 *         type: file
 *         required: true
 *         description: Audio file (MP3 or WAV)
 *     responses:
 *       200:
 *         description: Shopping cart data with processing time
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 items:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       name:
 *                         type: string
 *                       quantity:
 *                         type: number
 *                       unit:
 *                         type: string
 *                 processingTime:
 *                   type: number
 *                   description: Processing time in milliseconds
 */
router.post('/audio/cart', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    // Get userId from the authenticated request
    const userId = req.userId;

    const result = await audioService.processAudio(req.file, userId);
    const processingTime = Date.now() - req.startTime;
    
    res.json({
      ...result,
      processingTime: processingTime
    });
  } catch (error) {
    console.error('Error processing audio:', error);
    res.status(500).json({ 
      error: error.message,
      processingTime: Date.now() - req.startTime
    });
  }
});

/**
 * @swagger
 * /api/agent/cart/enrich:
 *   post:
 *     security:
 *       - bearerAuth: []
 *     summary: Processes a structured cart, matches products from nearby stores
 *     tags: [Agent]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               cart:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                     quantity:
 *                       type: number
 *                     unit:
 *                       type: string
 *               pincode:
 *                 type: string
 *                 description: Optional if latitude/longitude provided
 *               latitude:
 *                 type: number
 *                 description: Optional if pincode provided
 *               longitude:
 *                 type: number
 *                 description: Optional if pincode provided
 *               distance:
 *                 type: number
 *                 description: Search radius in kilometers (required with lat/long)
 *               webhookUrl:
 *                 type: string
 *                 description: Optional URL to receive the enrichment results
 *             oneOf:
 *               - required: [cart, pincode]
 *               - required: [cart, latitude, longitude, distance]
 *     responses:
 *       200:
 *         description: Best matching store's enriched cart
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 storeId:
 *                   type: string
 *                 storeName:
 *                   type: string
 *                 items:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       name:
 *                         type: string
 *                       quantity:
 *                         type: number
 *                       metadata:
 *                         type: object
 *                         properties:
 *                           matching:
 *                             type: object
 *                           recommendations:
 *                             type: array
 *                 completeness:
 *                   type: number
 *                   description: Percentage of items matched in the store
 *       400:
 *         description: Invalid request parameters
 *       404:
 *         description: No stores found for given pincode
 *       500:
 *         description: Server error
 */
router.post('/cart/enrich', async (req, res) => {
  try {
    const { cart, pincode, latitude, longitude, distance } = req.body;
    
    if (!cart || !Array.isArray(cart)) {
      return res.status(400).json({ 
        error: 'Invalid request. Cart array is required.' 
      });
    }

    // Validate location parameters
    if (!pincode && (!latitude || !longitude)) {
      return res.status(400).json({ 
        error: 'Either pincode or latitude/longitude must be provided.' 
      });
    }

    if (latitude && longitude && !distance) {
      return res.status(400).json({ 
        error: 'Distance is required when using latitude/longitude.' 
      });
    }

    // Create a job in the queue
    const job = await cartEnrichmentQueue.add({
      cart,
      pincode: pincode ? parseInt(pincode) : null,
      location: latitude && longitude ? {
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        distance: parseFloat(distance)
      } : null,
      webhookUrl: req.body.webhookUrl,
      timestamp: new Date()
    });

    res.json({
      message: 'Cart enrichment processing started',
      taskId: job.id,
      status: 'processing'
    });

  } catch (error) {
    console.error('Cart enrichment error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/agent/audio/cart/enrich:
 *   post:
 *     security:
 *       - bearerAuth: []
 *     summary: Process audio file and match products from nearby stores
 *     tags: [Agent]
 *     consumes:
 *       - multipart/form-data
 *     parameters:
 *       - in: formData
 *         name: audio
 *         type: file
 *         required: true
 *         description: Audio file (MP3 or WAV)
 *       - in: formData
 *         name: pincode
 *         type: string
 *         description: Optional if latitude/longitude provided
 *       - in: formData
 *         name: latitude
 *         type: number
 *         description: Optional if pincode provided
 *       - in: formData
 *         name: longitude
 *         type: number
 *         description: Optional if pincode provided
 *       - in: formData
 *         name: distance
 *         type: number
 *         description: Search radius in kilometers (required with lat/long)
 *       - in: formData
 *         name: webhookUrl
 *         type: string
 *         description: Optional URL to receive the results when processing is complete
 *     responses:
 *       200:
 *         description: Processing started
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 taskId:
 *                   type: string
 *                 status:
 *                   type: string
 */
router.post('/audio/cart/enrich', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    const { pincode, latitude, longitude, distance, webhookUrl } = req.body;

    // Validate location parameters
    if (!pincode && (!latitude || !longitude)) {
      return res.status(400).json({ 
        error: 'Either pincode or latitude/longitude must be provided.' 
      });
    }

    if (latitude && longitude && !distance) {
      return res.status(400).json({ 
        error: 'Distance is required when using latitude/longitude.' 
      });
    }

    // Create a temporary URL for the audio file
    const audioBuffer = req.file.buffer;
    const audioUrl = await require('../utils/audioConverter').createTemporaryUrl(audioBuffer);

    // Create a job in the queue
    const job = await cartEnrichmentQueue.add('audio-cart-enrichment', {
      audioUrl,
      userId: req.userId,
      pincode: pincode ? parseInt(pincode) : null,
      location: latitude && longitude ? {
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        distance: parseFloat(distance)
      } : null,
      webhookUrl,
      timestamp: new Date()
    });

    res.json({
      message: 'Audio cart enrichment processing started',
      taskId: job.id,
      status: 'processing'
    });

  } catch (error) {
    console.error('Error queueing audio cart enrichment:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router; 