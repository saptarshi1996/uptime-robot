import { OnWorkerEvent, Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Job } from "bullmq";
import { createTransport, type Transporter } from "nodemailer";
import type { Env } from "../config.js";
import { EMAIL_QUEUE, type Email } from "./mail.types.js";

@Processor(EMAIL_QUEUE)
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(config: ConfigService<Env, true>) {
    super();
    const user = config.get("SMTP_USER", { infer: true });
    const port = config.get("SMTP_PORT", { infer: true });
    this.from = config.get("MAIL_FROM", { infer: true });
    this.transport = createTransport({
      host: config.get("SMTP_HOST", { infer: true }),
      port,
      secure: port === 465,
      auth: user ? { user, pass: config.get("SMTP_PASS", { infer: true }) } : undefined,
    });
  }

  async process(job: Job<Email>) {
    await this.transport.sendMail({ from: this.from, ...job.data });
  }

  @OnWorkerEvent("failed")
  onFailed(job: Job | undefined, error: Error) {
    this.logger.error(`email job ${job?.id} failed: ${error.message}`);
  }

  @OnWorkerEvent("error")
  onError(error: Error) {
    this.logger.error(error);
  }
}
