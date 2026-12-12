const { PrismaClient } = require('@prisma/client');
const { catalogQueue, indexingQueue } = require('../config/bullConfig');
const indexingWorker = require('./indexingWorker');
const geospatialUtils = require('../utils/geospatialUtils');

const prisma = new PrismaClient();
const BATCH_SIZE = 100; // Configurable batch size

catalogQueue.process(async (job) => {
  const { pincode, userId } = job.data;
  let totalItems = 0;

  if (!userId) {
    throw new Error('userId is required for catalog processing');
  }

  try {
    const response = await fetch(process.env.CATALOG_SOURCE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ pincode }),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch catalogue from API: ${response.statusText}`);
    }

    const data = await response.json();

    // Process each store in the response
    const processedStores = await Promise.all(data.map(async (storeData) => {
      const { cataloguesArray, ...storeMetadata } = storeData;
      
      const store = await prisma.store.upsert({
        where: { externalId: storeData._id },
        update: {
          metadata: storeMetadata,
          lastUpdated: new Date(),
          pincode: parseInt(pincode),
          latitude: storeMetadata.storeAddress.latitude || null,
          longitude: storeMetadata.storeAddress.longitude || null,
          geohash: storeMetadata.storeAddress.latitude && storeMetadata.storeAddress.longitude 
            ? geospatialUtils.encodeGeohash(storeMetadata.storeAddress.latitude, storeMetadata.storeAddress.longitude)
            : null,
          userId: userId
        },
        create: {
          externalId: storeData._id,
          metadata: storeMetadata,
          pincode: parseInt(pincode),
          latitude: storeMetadata.storeAddress.latitude || null,
          longitude: storeMetadata.storeAddress.longitude || null,
          geohash: storeMetadata.storeAddress.latitude && storeMetadata.storeAddress.longitude 
            ? geospatialUtils.encodeGeohash(storeMetadata.storeAddress.latitude, storeMetadata.storeAddress.longitude)
            : null,
          userId: userId
        },
      });

      if (cataloguesArray && Array.isArray(cataloguesArray)) {
        const storeItems = [];
        for (let i = 0; i < cataloguesArray.length; i++) {
          const item = cataloguesArray[i];
          const storeItem = await prisma.storeItem.upsert({
            where: { 
              externalId_storeId: {
                externalId: item.productId,
                storeId: store.id
              }
            },
            update: {
              metadata: item,
              lastUpdated: new Date(),
              userId: userId
            },
            create: {
              externalId: item.productId,
              metadata: item,
              storeId: store.id,
              userId: userId
            },
          });
          storeItems.push(storeItem);

          if (storeItems.length === BATCH_SIZE || i === cataloguesArray.length - 1) {
            await indexingQueue.add('index-items', {
              storeItems: storeItems.map(item => item.id)
            });
            storeItems.length = 0;
          }
        }
        
        totalItems += cataloguesArray.length;
      }

      return store;
    }));

    return {
      storesProcessed: processedStores.length,
      itemsProcessed: totalItems
    };
  } catch (error) {
    throw error;
  }
}); 