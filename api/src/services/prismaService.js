const { PrismaClient } = require('@prisma/client');

class PrismaService {
  constructor() {
    this.prisma = new PrismaClient();
  }

  async createProcessingRecord(data) {
    const stringifiedOutput = typeof data.shoppingData === 'string' 
      ? data.shoppingData 
      : JSON.stringify(data.shoppingData);

    return this.prisma.processingRecord.create({
      data: {
        originalAudio: data.audioUrl,
        rawTranscription: data.transcription,
        structuredOutput: stringifiedOutput,
        processingTime: data.processingTime,
        userId: data.userId
      }
    });
  }

  async getProcessingRecord(id) {
    const record = await this.prisma.processingRecord.findUnique({
      where: { id }
    });
    
    if (record) {
      return {
        ...record,
        structuredOutput: JSON.parse(record.structuredOutput)
      };
    }
    return null;
  }
}

module.exports = new PrismaService();
