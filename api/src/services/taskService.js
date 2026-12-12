const { catalogQueue, indexingQueue, cartEnrichmentQueue } = require('../config/bullConfig');

class TaskService {
  constructor() {
    this.queues = {
      'catalog': catalogQueue,
      'indexing': indexingQueue,
      'cart-enrichment': cartEnrichmentQueue
    };
  }

  async getTaskStatus(taskId, queueType = null) {
    try {
      // If queue type is specified, check only that queue
      if (queueType && this.queues[queueType]) {
        return await this.getJobStatus(this.queues[queueType], taskId);
      }

      // Otherwise, search all queues
      for (const [type, queue] of Object.entries(this.queues)) {
        const status = await this.getJobStatus(queue, taskId);
        if (status) {
          return { ...status, queueType: type };
        }
      }

      return null;
    } catch (error) {
      throw new Error(`Failed to get task status: ${error.message}`);
    }
  }

  async getJobStatus(queue, jobId) {
    const job = await queue.getJob(jobId);
    
    if (!job) {
      return null;
    }

    const state = await job.getState();
    return {
      taskId: job.id,
      state,
      progress: job._progress,
      result: job.returnvalue,
      failedReason: job.failedReason,
      timestamp: job.timestamp,
      processedOn: job.processedOn,
      finishedOn: job.finishedOn
    };
  }
}

module.exports = new TaskService(); 