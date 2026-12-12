const { S3Client } = require('@aws-sdk/client-s3');

const r2Client = new S3Client({
  region: 'auto',
  endpoint: process.env.CLOUDFLARE_R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
  },
  requestChecksumCalculation: "WHEN_REQUIRED"
});

const removeChecksumHeaders = (headers) => {
  const checksumHeaders = [
    'x-amz-checksum-crc32',
    'x-amz-checksum-crc32c',
    'x-amz-checksum-sha1',
    'x-amz-checksum-sha256',
    'X-Amz-Checksum-Crc32',
    'X-Amz-Checksum-Crc32c',
    'X-Amz-Checksum-Sha1',
    'X-Amz-Checksum-Sha256'
  ];

  if (!headers) return;
  
  checksumHeaders.forEach(header => {
    delete headers[header];
    delete headers[header.toLowerCase()];
    delete headers[header.toUpperCase()];
  });
};

r2Client.middlewareStack.add(
  (next) =>
    async (args) => {
      if (!args.request) return next(args);

      // Clean headers from all possible locations
      removeChecksumHeaders(args.request.headers);
      removeChecksumHeaders(args.request?.unmarshalled?.headers);
      
      // Also check if headers exist as a function
      if (typeof args.request.headers === 'function') {
        const headers = args.request.headers();
        removeChecksumHeaders(headers);
        args.request.headers = () => headers;
      }

      return next(args);
    },
  { step: "build", name: "removeChecksumHeaders" }
);

module.exports = r2Client; 