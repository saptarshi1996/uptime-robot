import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import type { Queue } from "bullmq";
import { EMAIL_QUEUE, type Email } from "./mail.types.js";

@Injectable()
export class MailService {
  constructor(@InjectQueue(EMAIL_QUEUE) private readonly queue: Queue<Email>) {}

  async send(email: Email) {
    // Jobs carry raw tokens, so nothing is kept once they are done.
    await this.queue.add("send", email, {
      attempts: 5,
      backoff: { type: "exponential", delay: 5000 },
      removeOnComplete: true,
      removeOnFail: true,
    });
  }
}
