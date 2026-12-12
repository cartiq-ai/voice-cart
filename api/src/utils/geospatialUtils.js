const ngeohash = require('ngeohash');

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function toRad(degrees) {
  return degrees * Math.PI / 180;
}

function getPrecisionForDistance(distance) {
  // Approximate geohash precision for different distances
  if (distance <= 0.5) return 7;      // ~0.5km
  if (distance <= 2) return 6;        // ~2.5km
  if (distance <= 20) return 5;       // ~20km
  if (distance <= 100) return 4;      // ~100km
  return 3;                           // ~500km
}

function encodeGeohash(latitude, longitude) {
  return ngeohash.encode(latitude, longitude);
}

function getNeighborGeohashes(latitude, longitude, precision) {
  // Get the center geohash
  const centerHash = ngeohash.encode(latitude, longitude, precision);
  
  // Get all neighboring geohashes
  const neighbors = ngeohash.neighbors(centerHash);
  
  // Add the center hash to the array of geohashes
  return [centerHash, ...Object.values(neighbors)];
}

module.exports = {
  calculateDistance,
  getPrecisionForDistance,
  encodeGeohash,
  getNeighborGeohashes
}; 