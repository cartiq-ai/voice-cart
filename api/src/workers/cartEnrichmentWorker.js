const { cartEnrichmentQueue } = require('../config/bullConfig');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const cartEnrichmentService = require('../services/cartEnrichmentService');
const axios = require('axios');
const audioService = require('../services/audioService');
const geospatialUtils = require('../utils/geospatialUtils');

function calculateCompleteness(items) {
  if (!items?.length) return 0;
  const matchedItems = items.filter(item => item.metadata.matching !== null);
  return (matchedItems.length / items.length) * 100;
}

async function sendWebhook(url, data) {
  try {
    await axios.post(url, data, {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 5000 // 5 second timeout
    });
    console.log('Webhook sent successfully to:', url);
  } catch (error) {
    console.error('Webhook delivery failed:', {
      url,
      error: error.message
    });
  }
}

async function findStores(jobData) {
  const { pincode, location } = jobData;
  
  if (pincode) {
    // Find stores by pincode
    return prisma.store.findMany({
      where: { pincode }
    });
  } else {
    // Find stores by geolocation
    const { latitude, longitude, distance } = location;

    const precision = geospatialUtils.getPrecisionForDistance(distance);
    
    const neighborGeohashes = geospatialUtils.getNeighborGeohashes(latitude, longitude, precision);
    
    // First filter by geohash prefix
    const potentialStores = await prisma.store.findMany({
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
      }
    });
    
    // Then filter by actual distance
    return potentialStores.filter(store => {
      if (!store.latitude || !store.longitude) return false;
      
      const storeDistance = geospatialUtils.calculateDistance(
        latitude,
        longitude,
        store.latitude,
        store.longitude
      );
      
      return storeDistance <= distance;
    });
  }
}

cartEnrichmentQueue.process(async (job) => {
  const { cart, webhookUrl } = job.data;

  try {
    // Find stores using the new function
    const stores = await findStores(job.data);

    if (!stores.length) {
      throw new Error('No stores found in the specified area');
    }

    // Process all stores in parallel
    const enrichedCarts = await Promise.all(
      stores.map(store => 
        cartEnrichmentService.enrichCart(cart, store.id)
          .then(items => ({
            storeId: store.id,
            storeData: store.metadata,
            items,
            completeness: calculateCompleteness(items)
          }))
          .catch(error => ({
            storeId: store.id,
            error: error.message,
            completeness: 0
          }))
      )
    );

    // Sort by completeness and get the best match
    const bestMatch = enrichedCarts
      .sort((a, b) => b.completeness - a.completeness)[0];

    // Send webhook if URL was provided
    if (webhookUrl) {
      await sendWebhook(webhookUrl, {
        taskId: job.id,
        status: 'completed',
        result: bestMatch
      });
    }

    return bestMatch;
  } catch (error) {
    if (webhookUrl) {
      await sendWebhook(webhookUrl, {
        taskId: job.id,
        status: 'failed',
        error: error.message
      });
    }
    throw error;
  }
});

cartEnrichmentQueue.process('audio-cart-enrichment', async (job) => {
  const { audioUrl, userId, pincode, location, webhookUrl} = job.data;

  try {
    // Process the audio
    const audioResult = await audioService.processAudioFromUrl(audioUrl, userId);
    
    if (!audioResult.items?.length) {
      throw new Error('No items could be extracted from the audio');
    }

    // Find stores using the shared findStores function
    const stores = await findStores(job.data);

    if (!stores.length) {
      throw new Error('No stores found in the specified area');
    }

    // Process all stores in parallel
    const enrichedCarts = await Promise.all(
      stores.map(store => 
        cartEnrichmentService.enrichCart(audioResult.items, store.id)
          .then(items => ({
            storeId: store.id,
            storeData: store.metadata,
            items,
            completeness: calculateCompleteness(items)
          }))
          .catch(error => ({
            storeId: store.id,
            error: error.message,
            completeness: 0
          }))
      )
    );

    // Sort by completeness and get the best match
    const bestMatch = enrichedCarts
      .sort((a, b) => b.completeness - a.completeness)[0];

    const result = {
      ...bestMatch,
      originalItems: audioResult.items
    };

    // Send webhook if URL was provided
    if (webhookUrl) {
      await sendWebhook(webhookUrl, {
        taskId: job.id,
        status: 'completed',
        result
      });
    }

    return result;
  } catch (error) {
    // Send error to webhook if URL was provided
    if (webhookUrl) {
      await sendWebhook(webhookUrl, {
        taskId: job.id,
        status: 'failed',
        error: error.message
      });
    }
    throw error;
  }
});
