import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomBytes } from "node:crypto";
import type { AuthUser } from "../auth/auth.service.js";
import { ChecksScheduler } from "../checks/checks.scheduler.js";
import { parsePingTarget, parseTcpTarget } from "../checks/target.js";
import { assertPublicUrl, resolvePublic, UrlNotAllowedError } from "../checks/url-guard.js";
import type { Monitor } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { CreateMonitorDto, UpdateMonitorDto } from "./monitors.dto.js";

const DAY_MS = 24 * 60 * 60 * 1000;

type Row = {
  hour: Date;
  dns: number | null;
  tcp: number | null;
  tls: number | null;
  firstByte: number | null;
  download: number | null;
};

@Injectable()
export class MonitorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: ChecksScheduler,
  ) {}

  async list(user: AuthUser) {
    const monitors = await this.prisma.monitor.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    return this.withStats(monitors);
  }

  async get(user: AuthUser, id: string) {
    const [monitor] = await this.withStats([await this.find(user, id)]);
    return monitor;
  }

  async create(user: AuthUser, dto: CreateMonitorDto) {
    if (!user.verified) throw new ForbiddenException("Verify your email before adding monitors");
    const heartbeat = dto.type === "HEARTBEAT";
    if (!heartbeat) await this.checkTarget(dto.type, dto.url ?? "");
    const monitor = await this.prisma.monitor.create({
      data: {
        ...dto,
        url: heartbeat ? "" : dto.url!,
        keyword: dto.type === "HTTP" ? dto.keyword : null,
        heartbeatToken: heartbeat ? randomBytes(24).toString("base64url") : null,
        userId: user.id,
      },
    });
    await this.scheduler.schedule(monitor);
    return (await this.withStats([monitor]))[0];
  }

  async update(user: AuthUser, id: string, dto: UpdateMonitorDto) {
    const current = await this.find(user, id);
    // Heartbeat monitors have no address or keyword to change.
    const data =
      current.type === "HEARTBEAT"
        ? { ...dto, url: undefined, keyword: undefined }
        : current.type === "HTTP"
          ? dto
          : { ...dto, keyword: undefined };
    if (data.url !== undefined) await this.checkTarget(current.type, data.url);
    const monitor = await this.prisma.monitor.update({ where: { id }, data });
    const changed = monitor.url !== current.url || monitor.intervalSeconds !== current.intervalSeconds;
    if (changed && monitor.status !== "PAUSED") await this.scheduler.schedule(monitor);
    return (await this.withStats([monitor]))[0];
  }

  async remove(user: AuthUser, id: string) {
    await this.find(user, id);
    await this.prisma.monitor.delete({ where: { id } });
    await this.scheduler.unschedule(id);
  }

  // Closes any open incident without sending a recovery email.
  async pause(user: AuthUser, id: string) {
    await this.find(user, id);
    await this.prisma.$transaction([
      this.prisma.monitor.update({ where: { id }, data: { status: "PAUSED" } }),
      this.prisma.incident.updateMany({
        where: { monitorId: id, resolvedAt: null },
        data: { resolvedAt: new Date() },
      }),
    ]);
    await this.scheduler.unschedule(id);
    return this.get(user, id);
  }

  async resume(user: AuthUser, id: string) {
    const current = await this.find(user, id);
    if (current.status !== "PAUSED") throw new ConflictException("Monitor is not paused");
    const monitor = await this.prisma.monitor.update({
      where: { id },
      // A resumed heartbeat monitor gets a fresh grace period.
      data: {
        status: "PENDING",
        failureCount: 0,
        ...(current.type === "HEARTBEAT" && { lastHeartbeatAt: new Date() }),
      },
    });
    await this.scheduler.schedule(monitor);
    return (await this.withStats([monitor]))[0];
  }

  // Called by the monitored job itself, so there is no login: the token is the secret.
  async heartbeat(token: string) {
    const monitor = await this.prisma.monitor.findUnique({ where: { heartbeatToken: token } });
    if (!monitor) throw new NotFoundException("Unknown heartbeat");
    if (monitor.status !== "PAUSED") {
      await this.prisma.monitor.update({ where: { id: monitor.id }, data: { lastHeartbeatAt: new Date() } });
    }
  }

  // Average phase times per hour over the last 24 hours, successful checks only.
  async timings(user: AuthUser, id: string) {
    await this.find(user, id);
    const since = new Date(Date.now() - DAY_MS);
    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT date_trunc('hour', "checkedAt") AS hour,
             AVG("dnsMs")::float AS dns,
             AVG("tcpMs")::float AS tcp,
             AVG("tlsMs")::float AS tls,
             AVG("firstByteMs")::float AS "firstByte",
             AVG("downloadMs")::float AS download
      FROM "Check"
      WHERE "monitorId" = ${id} AND "checkedAt" >= ${since} AND up
      GROUP BY 1
      ORDER BY 1`;
    const round = (value: number | null) => (value === null ? 0 : Math.round(value));
    return rows.map((row) => ({
      hour: row.hour,
      dns: round(row.dns),
      tcp: round(row.tcp),
      tls: round(row.tls),
      firstByte: round(row.firstByte),
      download: round(row.download),
    }));
  }

  async incidents(user: AuthUser, id: string) {
    await this.find(user, id);
    return this.prisma.incident.findMany({
      where: { monitorId: id },
      orderBy: { startedAt: "desc" },
      take: 20,
    });
  }

  private async find(user: AuthUser, id: string) {
    const monitor = await this.prisma.monitor.findFirst({ where: { id, userId: user.id } });
    if (!monitor) throw new NotFoundException("Monitor not found");
    return monitor;
  }

  // Adds 24-hour uptime (percent, null before any check) and the latest latency.
  private async withStats(monitors: Monitor[]) {
    const ids = monitors.map((monitor) => monitor.id);
    const since = new Date(Date.now() - DAY_MS);
    const [counts, latest] = await Promise.all([
      this.prisma.check.groupBy({
        by: ["monitorId", "up"],
        where: { monitorId: { in: ids }, checkedAt: { gte: since } },
        _count: { _all: true },
      }),
      Promise.all(
        ids.map((monitorId) =>
          this.prisma.check.findFirst({
            where: { monitorId },
            orderBy: { checkedAt: "desc" },
            select: { up: true, totalMs: true },
          }),
        ),
      ),
    ]);
    return monitors.map((monitor, index) => {
      const mine = counts.filter((row) => row.monitorId === monitor.id);
      const total = mine.reduce((sum, row) => sum + row._count._all, 0);
      const up = mine.find((row) => row.up)?._count._all ?? 0;
      const last = latest[index];
      return {
        ...monitor,
        uptime: total === 0 ? null : Math.round((up / total) * 1000) / 10,
        latencyMs: last?.up ? last.totalMs : null,
      };
    });
  }

  // The address means a URL, host:port or host depending on the type.
  private async checkTarget(type: Monitor["type"], target: string) {
    try {
      if (type === "TCP") await resolvePublic(parseTcpTarget(target).host);
      else if (type === "PING") await resolvePublic(parsePingTarget(target), 4);
      else await assertPublicUrl(target);
    } catch (error) {
      if (error instanceof UrlNotAllowedError) throw new BadRequestException(error.message);
      throw error;
    }
  }
}
