const audioConverter = require('../utils/audioConverter');
const replicateService = require('./replicateService');
const gptService = require('./gptService');
const prismaService = require('./prismaService');
const axios = require('axios');

class AudioService {
  async processAudio(file, userId) {
    const startTime = Date.now();
    try {
      // Convert audio to WAV if needed
      const wavBuffer = await audioConverter.convertToWav(file);
      
      // Create temporary URL for the audio file
      const audioUrl = await audioConverter.createTemporaryUrl(wavBuffer);
      
      // Run transcription
      const transcription = await replicateService.transcribeAudio(wavBuffer);
      
      // Process transcription with GPT-4
      const shoppingData = await gptService.processTranscription(transcription);
      
      // Calculate processing time
      const processingTime = Date.now() - startTime;

      // Store the processing record with userId
      await prismaService.createProcessingRecord({
        audioUrl,
        transcription,
        shoppingData,
        processingTime,
        userId
      });
      
      return {
        ...shoppingData,
        processingTime
      };
    } catch (error) {
      throw new Error(`Failed to process audio: ${error.message}`);
    }
  }

  async processAudioFromUrl(audioUrl, userId) {
    try {
      // Download the audio file
      const response = await axios({
        method: 'GET',
        url: audioUrl,
        responseType: 'arraybuffer'
      });

      // Create a file-like object
      const file = {
        buffer: Buffer.from(response.data),
        mimetype: 'audio/wav'
      };

      // Pass userId to processAudio
      return this.processAudio(file, userId);
    } catch (error) {
      throw new Error(`Failed to process audio from URL: ${error.message}`);
    }
  }
}

module.exports = new AudioService(); 