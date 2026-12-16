import { OnWorkerEvent, Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger, OnApplicationBootstrap } from "@nestjs/common";
import type { Job } from "bullmq";
import { PrismaService } from "../prisma/prisma.service.js";
import { CHECKS_QUEUE, ChecksScheduler } from "./checks.scheduler.js";
import { probe, type ProbeResult } from "./probe.js";
import { sslExpiry } from "./ssl.js";
import { assertPublicUrl } from "./url-guard.js";

// Consecutive failures before a monitor is marked DOWN.
export const FAILURE_THRESHOLD = 3;

type CheckJob = { monitorId: string };

@Processor(CHECKS_QUEUE, { concurrency: 20 })
export class ChecksProcessor extends WorkerHost implements OnApplicationBootstrap {
  private readonly logger = new Logger(ChecksProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: ChecksScheduler,
  ) {
    super();
  }

  // Schedulers live in Redis, so rebuild them from Postgres on every start.
  async onApplicationBootstrap() {
    const monitors = await this.prisma.monitor.findMany({
      where: { status: { not: "PAUSED" } },
      select: { id: true, url: true, intervalSeconds: true },
    });
    await this.scheduler.syncAll(monitors);
    this.logger.log(`Scheduled ${monitors.length} monitors`);
  }

  async process(job: Job<CheckJob>) {
    const monitor = await this.prisma.monitor.findUnique({ where: { id: job.data.monitorId } });
    if (!monitor) {
      await this.scheduler.unschedule(job.data.monitorId);
      return;
    }
    if (monitor.status === "PAUSED") return;

    if (job.name === "ssl") {
      const sslExpiresAt = await sslExpiry(await assertPublicUrl(monitor.url));
      await this.prisma.monitor.update({ where: { id: monitor.id }, data: { sslExpiresAt } });
      return;
    }

    const result = await probe(monitor.url, monitor.timeoutMs);
    await this.record(monitor.id, result);
  }

  private async record(monitorId: string, result: ProbeResult) {
    try {
      await this.prisma.check.create({ data: { monitorId, ...result } });
    } catch {
      return; // The monitor was deleted while the probe ran.
    }
    // A monitor paused mid-probe stays paused.
    const active = { id: monitorId, status: { not: "PAUSED" as const } };
    if (result.up) {
      await this.prisma.monitor.updateMany({
        where: active,
        data: { status: "UP", failureCount: 0 },
      });
      return;
    }
    await this.prisma.monitor.updateMany({
      where: active,
      data: { failureCount: { increment: 1 } },
    });
    await this.prisma.monitor.updateMany({
      where: { ...active, failureCount: { gte: FAILURE_THRESHOLD } },
      data: { status: "DOWN" },
    });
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
