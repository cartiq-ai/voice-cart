const { MeiliSearch } = require('meilisearch');

const client = new MeiliSearch({
  host: process.env.MEILISEARCH_HOST || 'http://localhost:7700',
  apiKey: process.env.MEILISEARCH_API_KEY,
  requestConfig: {
    timeout: 30000,     // 30 seconds for regular requests
    retries: 3
  },
  waitForTaskTimeout: 60000  // 60 seconds for task completion
});

const STORE_ITEMS_INDEX = 'store_items';

async function createIndexIfNotExists() {
    try {
      // Create index with explicit primary key
      await client.createIndex(STORE_ITEMS_INDEX, {
        primaryKey: 'id'  // Explicitly set the primary key
      }).catch(error => {
        // Ignore error if index already exists
        if (!error.message.includes('Index already exists')) {
          throw error;
        }
      });
  
      // Configure the index settings
      const index = client.index(STORE_ITEMS_INDEX);
      await index.updateSettings({
        searchableAttributes: [
          'productName',
          'description',
          'brand',
          'categoryId',
          'subCategoryId',
          'code',
        ],
        filterableAttributes: [
          'categoryId',
          'subCategoryId',
          'brand',
          'status',
          'price',
          'discountedPrice',
          'storeId',
        ],
        sortableAttributes: [
          'price',
          'discountedPrice',
        ]
      });
  
      return true;
    } catch (error) {
      console.error('Failed to create/configure index:', {
        error: error.message,
        details: error.cause || error
      });
      return false;
    }
  }
  

async function updateStoreItemIndex(storeItem) {
  try {
    // Ensure index exists
    await createIndexIfNotExists();
    const index = client.index(STORE_ITEMS_INDEX);
    
    // Format document for MeiliSearch
    const documentToIndex = {
      id: storeItem.id,
      externalId: storeItem.externalId,
      storeId: storeItem.storeId,
      productName: storeItem.metadata.productName,
      description: storeItem.metadata.description,
      brand: storeItem.metadata.brand,
      categoryId: storeItem.metadata.categoryId,
      subCategoryId: storeItem.metadata.subCategoryId,
      price: parseFloat(storeItem.metadata.price),
      discountedPrice: parseFloat(storeItem.metadata.discountedPrice),
      status: storeItem.metadata.status,
      code: storeItem.metadata.code
    };

    // Add document and get task
    const task = await index.addDocuments([documentToIndex]);
    
    if (task && task.taskUid) {
      // Only wait for task if we have a valid taskUid
      console.log('Waiting for task:', task.taskUid);
      await index.waitForTask(task.taskUid);
      console.log('Document indexed successfully:', {
        documentId: storeItem.id,
        taskUid: task.taskUid
      });
    } else {
      console.log('Document added but no task ID returned:', {
        documentId: storeItem.id,
        task
      });
    }
    
    return true;
  } catch (error) {
    console.error('Detailed MeiliSearch indexing error:', {
      storeItemId: storeItem.id,
      error: error.message,
      stack: error.stack,
      taskInfo: error.taskUid || 'No task ID',
      response: error.response?.body || null
    });
    return false;
  }
}

async function bulkUpdateStoreItems(storeItems) {
  try {
    // Ensure index exists
    await createIndexIfNotExists();
    const index = client.index(STORE_ITEMS_INDEX);
    
    // Format all documents for MeiliSearch
    const documentsToIndex = storeItems.map(storeItem => ({
      id: storeItem.id,
      externalId: storeItem.externalId,
      storeId: storeItem.storeId,
      productName: storeItem.metadata.productName,
      description: storeItem.metadata.description,
      brand: storeItem.metadata.brand,
      categoryId: storeItem.metadata.categoryId,
      subCategoryId: storeItem.metadata.subCategoryId,
      price: parseFloat(storeItem.metadata.price),
      discountedPrice: parseFloat(storeItem.metadata.discountedPrice),
      status: storeItem.metadata.status,
      code: storeItem.metadata.code
    }));

    // Add documents in bulk and get task
    const task = await index.addDocuments(documentsToIndex);
    
    if (task && task.taskUid) {
      console.log('Waiting for bulk indexing task:', task.taskUid);
      await index.waitForTask(task.taskUid, { timeoutMs: 60000 });
      console.log('Bulk indexing completed successfully:', {
        documentCount: documentsToIndex.length,
        taskUid: task.taskUid
      });
    }
    
    return true;
  } catch (error) {
    console.error('Bulk indexing error:', {
      error: error.message,
      stack: error.stack,
      taskInfo: error.taskUid || 'No task ID',
      response: error.response?.body || null
    });
    return false;
  }
}

async function testMeiliSearchConnection() {
  try {
    const health = await client.health();
    const stats = await client.getStats();
    console.log('MeiliSearch connection successful:', {
      health,
      databaseSize: stats.databaseSize,
      indexes: stats.indexes
    });
    return true;
  } catch (error) {
    console.error('MeiliSearch connection failed:', {
      host: process.env.MEILISEARCH_HOST,
      error: error.message,
      stack: error.stack
    });
    return false;
  }
}

module.exports = {
  createIndexIfNotExists,
  updateStoreItemIndex,
  bulkUpdateStoreItems,
  testMeiliSearchConnection,
  client,
  STORE_ITEMS_INDEX
}; 