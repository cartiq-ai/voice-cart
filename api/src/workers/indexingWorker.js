const { PrismaClient } = require('@prisma/client');
const { indexingQueue } = require('../config/bullConfig');
const meilisearchService = require('../services/meilisearchService');

const prisma = new PrismaClient();

indexingQueue.process('index-items', async (job) => {
  const { storeItems: storeItemIds } = job.data;

  try {
    const storeItems = await prisma.storeItem.findMany({
      where: {
        id: {
          in: storeItemIds
        }
      }
    });

    if (!storeItems.length) {
      throw new Error(`No store items found for batch`);
    }

    await meilisearchService.bulkUpdateStoreItems(storeItems);
    return { success: true, itemsProcessed: storeItems.length };
  } catch (error) {
    console.error('MeiliSearch batch indexing failed:', {
      error: error.message
    });
    throw error;
  }
}); 