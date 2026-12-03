import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { MailService } from "./mail.service.js";
import { EMAIL_QUEUE } from "./mail.types.js";

// Producer side, used by the API: it only enqueues.
@Module({
  imports: [BullModule.registerQueue({ name: EMAIL_QUEUE })],
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
