const express = require('express');
const router = express.Router();
const taskService = require('../services/taskService');
const { catalogQueue, indexingQueue, cartEnrichmentQueue } = require('../config/bullConfig');

/**
 * @swagger
 * /api/task/{taskId}:
 *   get:
 *     security:
 *       - bearerAuth: []
 *     summary: Get task processing status
 *     tags: [Task]
 *     parameters:
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *         description: Task ID from any processing request
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [catalog, indexing, cart-enrichment]
 *         description: Optional queue type to search in
 *     responses:
 *       200:
 *         description: Current status of the task
 *       404:
 *         description: Task not found
 *       500:
 *         description: Server error
 */
router.get('/:taskId', async (req, res) => {
  try {
    const { taskId } = req.params;
    const { type } = req.query;

    const status = await taskService.getTaskStatus(taskId, type);
    
    if (!status) {
      return res.status(404).json({ error: 'Task not found' });
    }

    res.json(status);
  } catch (error) {
    console.error('Error fetching task status:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/task/clear:
 *   post:
 *     security:
 *       - bearerAuth: []
 *     summary: Clear all worker queues (Admin only)
 *     tags: [Task]
 *     responses:
 *       200:
 *         description: Queues cleared successfully
 *       500:
 *         description: Server error
 */
router.post('/clear', async (req, res) => {
  try {
    // Clear all queues
    await catalogQueue.empty();
    await indexingQueue.empty();
    await cartEnrichmentQueue.empty();

    // Clean the completed and failed jobs
    await catalogQueue.clean(0, 'completed');
    await catalogQueue.clean(0, 'failed');
    await indexingQueue.clean(0, 'completed');
    await indexingQueue.clean(0, 'failed');
    await cartEnrichmentQueue.clean(0, 'completed');
    await cartEnrichmentQueue.clean(0, 'failed');

    res.json({
      message: 'All queues cleared successfully',
      queues: ['catalog-processing', 'meilisearch-indexing', 'cart-enrichment']
    });
  } catch (error) {
    console.error('Error clearing queues:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router; 