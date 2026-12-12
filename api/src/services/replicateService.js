const Replicate = require('replicate');

class ReplicateService {
  constructor() {
    this.replicate = new Replicate({
      auth: process.env.REPLICATE_API_TOKEN,
    });
  }

  async transcribeAudio(wavBuffer) {
    try {
      // First, we need to create a temporary URL for the audio file
      const audioUrl = await require('../utils/audioConverter').createTemporaryUrl(wavBuffer);

      const output = await this.replicate.run(
        "vaibhavs10/incredibly-fast-whisper:3ab86df6c8f54c11309d4d1f930ac292bad43ace52d10c80d87eb258b3c9f79c",
        {
          input: {
            task: "transcribe",
            audio: audioUrl,
            language: "None",
            timestamp: "chunk",
            batch_size: 64,
            diarise_audio: false
          }
        }
      );

      console.log(output);

      if (!output || !output.text) {
        throw new Error('Failed to get transcription from Replicate');
      }

      return output.text;
    } catch (error) {
      throw new Error(`Replicate transcription failed: ${error.message}`);
    }
  }
}

module.exports = new ReplicateService(); 