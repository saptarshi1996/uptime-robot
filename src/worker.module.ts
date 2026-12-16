import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ChecksModule } from "./checks/checks.module.js";
import { ChecksProcessor } from "./checks/checks.processor.js";
import { validateEnv } from "./config.js";
import { MailProcessor } from "./mail/mail.processor.js";
import { EMAIL_QUEUE } from "./mail/mail.types.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { QueueModule } from "./queue/queue.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    PrismaModule,
    QueueModule,
    ChecksModule,
    BullModule.registerQueue({ name: EMAIL_QUEUE }),
  ],
  providers: [ChecksProcessor, MailProcessor],
})
export class WorkerModule {}
