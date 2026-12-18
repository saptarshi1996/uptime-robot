import { BadGatewayException, BadRequestException, Injectable } from "@nestjs/common";
import type { AuthUser } from "../auth/auth.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { parseWebhook, sendWebhook, WebhookNotAllowedError, type WebhookKind } from "./webhook.js";

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  // The address itself is a secret, so only its kind is ever returned.
  async get(user: AuthUser): Promise<{ webhook: WebhookKind | null }> {
    const row = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { alertWebhookUrl: true },
    });
    return { webhook: row?.alertWebhookUrl ? parseWebhook(row.alertWebhookUrl) : null };
  }

  async set(user: AuthUser, url: string | null) {
    if (url !== null) {
      try {
        parseWebhook(url);
      } catch (error) {
        if (error instanceof WebhookNotAllowedError) throw new BadRequestException(error.message);
        throw error;
      }
    }
    await this.prisma.user.update({ where: { id: user.id }, data: { alertWebhookUrl: url } });
    return this.get(user);
  }

  async test(user: AuthUser) {
    const row = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { alertWebhookUrl: true },
    });
    if (!row?.alertWebhookUrl) throw new BadRequestException("No webhook is set");
    try {
      await sendWebhook(row.alertWebhookUrl, "Test alert from Uptime Robot. Alerts are working.");
    } catch {
      throw new BadGatewayException("The webhook did not accept the message");
    }
  }
}
