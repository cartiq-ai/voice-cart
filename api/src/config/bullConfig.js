const Bull = require('bull');

const REDIS_CONFIG = {
  redis: {
    port: process.env.REDIS_PORT || 6379,
    host: process.env.REDIS_HOST || '127.0.0.1',
    db: process.env.REDIS_DB || 0,
    password: process.env.REDIS_PASSWORD,
    tls: process.env.REDIS_TLS === 'true' ? {} : undefined,
  }
};

// Initialize queues
const catalogQueue = new Bull('catalog-processing', REDIS_CONFIG);
const indexingQueue = new Bull('meilisearch-indexing', REDIS_CONFIG);
const cartEnrichmentQueue = new Bull('cart-enrichment', REDIS_CONFIG);
module.exports = {
  REDIS_CONFIG,
  catalogQueue,
  indexingQueue,
  cartEnrichmentQueue
}; 