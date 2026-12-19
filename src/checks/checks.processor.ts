import { OnWorkerEvent, Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger, OnApplicationBootstrap } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Job } from "bullmq";
import { sendWebhook } from "../alerts/webhook.js";
import type { Env } from "../config.js";
import { MailService } from "../mail/mail.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { downEmail, recoveryEmail, sslEmail } from "./alert-emails.js";
import { CHECKS_QUEUE, ChecksScheduler } from "./checks.scheduler.js";
import { rollUpOldChecks } from "./retention.js";
import type { ProbeResult } from "./probe.js";
import { runCheck } from "./run-check.js";
import { sslExpiry } from "./ssl.js";
import { certificateRenewed, daysUntil, sslWarningLevel } from "./ssl-warning.js";
import { assertPublicUrl } from "./url-guard.js";

// Consecutive failures before a monitor is marked DOWN.
export const FAILURE_THRESHOLD = 3;

type CheckJob = { monitorId?: string };
type Owner = { email: string; emailVerifiedAt: Date | null; alertWebhookUrl: string | null };
type Target = { id: string; name: string; url: string; status: string; user: Owner };

@Processor(CHECKS_QUEUE, { concurrency: 20 })
export class ChecksProcessor extends WorkerHost implements OnApplicationBootstrap {
  private readonly logger = new Logger(ChecksProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: ChecksScheduler,
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>,
  ) {
    super();
  }

  // Schedulers live in Redis, so rebuild them from Postgres on every start.
  async onApplicationBootstrap() {
    const monitors = await this.prisma.monitor.findMany({
      where: { status: { not: "PAUSED" } },
      select: { id: true, type: true, url: true, intervalSeconds: true },
    });
    await this.scheduler.syncAll(monitors);
    this.logger.log(`Scheduled ${monitors.length} monitors`);
  }

  async process(job: Job<CheckJob>) {
    if (job.name === "rollup") {
      const removed = await rollUpOldChecks(this.prisma);
      this.logger.log(`Rolled up ${removed} old checks`);
      return;
    }
    const monitorId = job.data.monitorId ?? "";
    const monitor = await this.prisma.monitor.findUnique({
      where: { id: monitorId },
      include: { user: { select: { email: true, emailVerifiedAt: true, alertWebhookUrl: true } } },
    });
    if (!monitor) {
      await this.scheduler.unschedule(monitorId);
      return;
    }
    if (monitor.status === "PAUSED") return;

    if (job.name === "ssl") {
      await this.checkCertificate(monitor);
      return;
    }

    const result = await runCheck(monitor);
    await this.record(monitor, result);
  }

  // Stores the expiry date and sends a warning at each threshold, once per certificate.
  private async checkCertificate(monitor: Target & { sslExpiresAt: Date | null; sslWarnLevel: number | null }) {
    const expiresAt = await sslExpiry(await assertPublicUrl(monitor.url));
    let level = certificateRenewed(monitor.sslExpiresAt, expiresAt) ? null : monitor.sslWarnLevel;
    if (expiresAt) {
      const daysLeft = daysUntil(expiresAt, new Date());
      const due = sslWarningLevel(daysLeft, level);
      if (due !== null) {
        const email = sslEmail(
          monitor.user.email,
          monitor,
          expiresAt,
          daysLeft,
          this.config.get("APP_URL", { infer: true }),
        );
        if (await this.alert(monitor.user, email)) level = due;
      }
    }
    await this.prisma.monitor.update({
      where: { id: monitor.id },
      data: { sslExpiresAt: expiresAt, sslWarnLevel: level },
    });
  }

  private async record(monitor: Target, result: ProbeResult) {
    try {
      await this.prisma.check.create({ data: { monitorId: monitor.id, ...result } });
    } catch {
      return; // The monitor was deleted while the probe ran.
    }
    // A monitor paused mid-probe stays paused.
    const active = { id: monitor.id, status: { not: "PAUSED" as const } };
    if (result.up) {
      const { count } = await this.prisma.monitor.updateMany({
        where: active,
        data: { status: "UP", failureCount: 0 },
      });
      if (count > 0) await this.recover(monitor);
      return;
    }
    // Planned downtime: the failed check is kept, but it counts towards nothing.
    if (await this.underMaintenance(monitor.id)) return;
    await this.prisma.monitor.updateMany({
      where: active,
      data: { failureCount: { increment: 1 } },
    });
    const { count } = await this.prisma.monitor.updateMany({
      where: { ...active, failureCount: { gte: FAILURE_THRESHOLD } },
      data: { status: "DOWN" },
    });
    if (count > 0 && monitor.status !== "DOWN") await this.openIncident(monitor, result.error);
  }

  private async underMaintenance(monitorId: string) {
    const now = new Date();
    const window = await this.prisma.maintenanceWindow.findFirst({
      where: { monitorId, startsAt: { lte: now }, endsAt: { gt: now } },
      select: { id: true },
    });
    return window !== null;
  }

  // The partial unique index allows one open incident per monitor, so a
  // duplicate here means another job already opened it and sent the alert.
  private async openIncident(monitor: Target, cause: string | null) {
    try {
      await this.prisma.incident.create({ data: { monitorId: monitor.id, cause } });
    } catch {
      return;
    }
    await this.alert(
      monitor.user,
      downEmail(monitor.user.email, monitor, cause, this.config.get("APP_URL", { infer: true })),
    );
  }

  private async recover(monitor: Target) {
    const open = await this.prisma.incident.findFirst({
      where: { monitorId: monitor.id, resolvedAt: null },
    });
    if (!open) return;
    const resolvedAt = new Date();
    // Pausing closes incidents too, in which case there is nothing to announce.
    const { count } = await this.prisma.incident.updateMany({
      where: { id: open.id, resolvedAt: null },
      data: { resolvedAt },
    });
    if (count === 0) return;
    await this.alert(
      monitor.user,
      recoveryEmail(
        monitor.user.email,
        monitor,
        resolvedAt.getTime() - open.startedAt.getTime(),
        this.config.get("APP_URL", { infer: true }),
      ),
    );
  }

  // Unverified accounts get no alerts. A delivery failure must not fail the check.
  private async alert(owner: Owner, email: Parameters<MailService["send"]>[0]): Promise<boolean> {
    if (!owner.emailVerifiedAt) return false;
    try {
      await this.mail.send(email);
    } catch (error) {
      this.logger.error(`Could not queue alert email: ${(error as Error).message}`);
    }
    if (owner.alertWebhookUrl) {
      try {
        await sendWebhook(owner.alertWebhookUrl, `${email.subject}\n${email.text}`);
      } catch (error) {
        this.logger.error(`Could not deliver webhook alert: ${(error as Error).message}`);
      }
    }
    return true;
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
