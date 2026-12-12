const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
const { Readable } = require('stream');
const { PassThrough } = require('stream');
const { PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const r2Client = require('../config/r2Config');
const { v4: uuidv4 } = require('uuid');

ffmpeg.setFfmpegPath(ffmpegPath);

class AudioConverter {
  async convertToWav(file) {
    return new Promise((resolve, reject) => {
      const inputStream = new Readable();
      inputStream.push(file.buffer);
      inputStream.push(null);

      const chunks = [];
      const outputStream = new PassThrough();

      outputStream.on('data', chunk => chunks.push(chunk));
      outputStream.on('end', () => resolve(Buffer.concat(chunks)));

      ffmpeg(inputStream)
        .toFormat('wav')
        .audioChannels(1)
        .audioFrequency(16000)
        .on('error', error => reject(error))
        .pipe(outputStream);
    });
  }

  async createTemporaryUrl(buffer) {
    try {
      const fileName = `audio-${uuidv4()}.wav`;
      
      // Upload the file to R2 with modified parameters
      const uploadCommand = new PutObjectCommand({
        Bucket: process.env.CLOUDFLARE_R2_BUCKET,
        Key: fileName,
        Body: buffer,
        ContentType: 'audio/wav',
      });

      await r2Client.send(uploadCommand);

      // Create the direct R2 URL
      const fileUrl = `${process.env.CLOUDFLARE_R2_BASE_URL}/${fileName}`;

      // Schedule file deletion after 1 hour
      setTimeout(async () => {
        try {
          const deleteCommand = new DeleteObjectCommand({
            Bucket: process.env.CLOUDFLARE_R2_BUCKET,
            Key: fileName,
          });
          await r2Client.send(deleteCommand);
        } catch (error) {
          console.error('Error deleting temporary file:', error);
        }
      }, 3600 * 1000);

      return fileUrl;
    } catch (error) {
      throw new Error(`Failed to create temporary URL: ${error.message}`);
    }
  }
}

module.exports = new AudioConverter(); 