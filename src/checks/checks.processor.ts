import { OnWorkerEvent, Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";

// Placeholder processor: real checks arrive in step 3.
@Processor("checks")
export class ChecksProcessor extends WorkerHost {
  private readonly logger = new Logger(ChecksProcessor.name);

  async process(job: Job) {
    this.logger.log(`received job ${job.id}`);
  }

  @OnWorkerEvent("ready")
  onReady() {
    this.logger.log("Worker ready");
  }

  @OnWorkerEvent("error")
  onError(error: Error) {
    this.logger.error(error);
  }
}
