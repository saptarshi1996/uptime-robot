import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { CHECKS_QUEUE, ChecksScheduler } from "./checks.scheduler.js";

// Used by the API to schedule checks and by the worker, which also runs them.
@Module({
  imports: [BullModule.registerQueue({ name: CHECKS_QUEUE })],
  providers: [ChecksScheduler],
  exports: [ChecksScheduler],
})
export class ChecksModule {}
