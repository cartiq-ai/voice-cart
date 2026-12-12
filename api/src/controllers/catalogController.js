const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const meilisearchService = require('../services/meilisearchService');
const { catalogQueue } = require('../config/bullConfig');
const geospatialUtils = require('../utils/geospatialUtils');


/**
 * @swagger
 * /api/catalog/store:
 *   post:
 *     security:
 *       - bearerAuth: []
 *     summary: Create or update new store
 *     tags: [Catalog]
 *     parameters:
 *       - in: body
 *         name: store
 *         schema:
 *           type: object
 *         description: Store details
 *     responses:
 *       200:
 *         description: Task added to queue
 */


router.get('/store', async (req, res) => {

  // Assume the following fields
  
    
});


/**
 * @swagger
 * /api/catalog/item/search:
 *   get:
 *     security:
 *       - bearerAuth: []
 *     summary: Search store items
 *     tags: [Catalog]
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         description: Search query
 *       - in: query
 *         name: filters
 *         schema:
 *           type: string
 *         description: Filter conditions in MeiliSearch format
 *     responses:
 *       200:
 *         description: Search results
 */
router.get('/item/search', async (req, res) => {
    try {
      const { q = '', filters, sort, storeId } = req.query;

      // Lets write out an item search abstraction here



      const index = meilisearchService.client.index(meilisearchService.STORE_ITEMS_INDEX);
  
      const searchOptions = {
        limit: 20,
        offset: 0,
        attributesToRetrieve: [
          'id',
          'externalId',
          'productName',
          'description',
          'brand',
          'categoryId',
          'subCategoryId',
          'price',
          'discountedPrice',
          'status',
          'code',
          'metadata'
        ],
        hybrid: {
          embedder: 'openai',
          semanticRatio: 0.7
        }
      };
  
      // Use externalId for store filtering
      if (storeId) {
        // Find the store's internal ID using the externalId
        const store = await prisma.store.findUnique({
          where: { externalId: storeId }
        });
  
        if (!store) {
          return res.status(404).json({ error: 'Store not found' });
        }
  
        const storeFilter = `storeId = ${store.id}`;
        searchOptions.filter = filters 
          ? `${filters} AND ${storeFilter}`
          : storeFilter;
      } else if (filters) {
        searchOptions.filter = filters;
      }
  
      if (sort) {
        searchOptions.sort = [sort];
      }
  
      const results = await index.search(q, searchOptions);
  
      // For each hit, fetch the complete metadata from Prisma
      const enrichedHits = await Promise.all(results.hits.map(async (hit) => {
        const storeItem = await prisma.storeItem.findUnique({
          where: { id: hit.id },
          select: { metadata: true }
        });
        return {
          ...hit,
          metadata: storeItem?.metadata || {}
        };
      }));
  
      res.json({
        ...results,
        hits: enrichedHits
      });
    } catch (error) {
      console.error('Error searching items:', error);
      res.status(500).json({ error: error.message });
    }
  });

/**
 * @swagger
 * /api/catalog/stores/pincode/{pincode}:
 *   get:
 *     security:
 *       - bearerAuth: []
 *     summary: Get all stores in a pincode with their item counts
 *     tags: [Catalog]
 *     parameters:
 *       - in: path
 *         name: pincode
 *         required: true
 *         schema:
 *           type: string
 *         description: Pincode to search stores in
 *     responses:
 *       200:
 *         description: List of stores in the pincode
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 pincode:
 *                   type: string
 *                 storeCount:
 *                   type: number
 *                 stores:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       name:
 *                         type: string
 *                       itemCount:
 *                         type: number
 *       500:
 *         description: Server error
 */
router.get('/stores/pincode/:pincode', async (req, res) => {
  try {
    const { pincode } = req.params;
    const parsedPincode = parseInt(pincode);
    
    const stores = await prisma.store.findMany({
      where: {
        pincode: {
          equals: parsedPincode
        }
      },
      select: {
        id: true,
        metadata: true,
        _count: {
          select: { storeItems: true }
        }
      }
    });

    res.json({
      pincode,
      storeCount: stores.length,
      stores: stores.map(store => ({
        id: store.id,
        name: store.metadata.storeName,
        itemCount: store._count.storeItems
      }))
    });
  } catch (error) {
    console.error('Store lookup error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/catalog/stores/nearby:
 *   get:
 *     security:
 *       - bearerAuth: []
 *     summary: Get stores nearby a given location
 *     tags: [Catalog]
 *     parameters:
 *       - in: query
 *         name: latitude
 *         schema:
 *           type: string
 *         description: Latitude of the location
 *       - in: query
 *         name: longitude
 *         schema:
 *           type: string
 *         description: Longitude of the location
 *       - in: query
 *         name: distance
 *         schema:
 *           type: string
 *         description: Distance in kilometers (default 5)
 *     responses:
 *       200:
 *         description: List of stores nearby the specified location
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 count:
 *                   type: number
 *                 stores:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       name:
 *                         type: string
 *                       distance:
 *                         type: string
 *                       itemCount:
 *                         type: number
 *                       location:
 *                         type: object
 *                         properties:
 *                           latitude:
 *                             type: string
 *                           longitude:
 *                             type: string
 *       500:
 *         description: Server error
 */
router.get('/stores/nearby', async (req, res) => {
  try {
    const { latitude, longitude, distance = 5 } = req.query; // distance in km
    
    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }

    // Convert to numbers
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);
    const dist = parseFloat(distance);

    const precision = geospatialUtils.getPrecisionForDistance(dist);

    // Get geohash for the target location (using 6 chars for ~1km precision)
    const neighborGeohashes = geospatialUtils.getNeighborGeohashes(lat, lon, precision);

    // First filter by geohash to reduce the number of distance calculations
    const stores = await prisma.store.findMany({
      where: {
        AND: [
          {
            OR: neighborGeohashes.map(geohash => ({
              geohash: {
                startsWith: geohash
              }
            }))
          },
          {
            latitude: { not: null },
            longitude: { not: null }
          }
        ]
      },
      select: {
        id: true,
        latitude: true,
        longitude: true,
        metadata: true,
        _count: {
          select: { storeItems: true }
        }
      }
    });

    // Filter stores by actual distance and sort by distance
    const nearbyStores = stores
      .map(store => ({
        ...store,
        distance: geospatialUtils.calculateDistance(
          lat, lon,
          store.latitude,
          store.longitude
        )
      }))
      .filter(store => store.distance <= dist)
      .sort((a, b) => a.distance - b.distance);

    res.json({
      count: nearbyStores.length,
      stores: nearbyStores.map(store => ({
        id: store.id,
        name: store.metadata.storeName,
        distance: store.distance.toFixed(2),
        itemCount: store._count.storeItems,
        location: {
          latitude: store.latitude,
          longitude: store.longitude
        }
      }))
    });
  } catch (error) {
    console.error('Store lookup error:', error);
    res.status(500).json({ error: error.message });
  }
});
  
module.exports = router; 