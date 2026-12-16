import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "../auth/auth.service.js";
import { assertPublicUrl, UrlNotAllowedError } from "../checks/url-guard.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { CreateMonitorDto, UpdateMonitorDto } from "./monitors.dto.js";

@Injectable()
export class MonitorsService {
  constructor(private readonly prisma: PrismaService) {}

  list(user: AuthUser) {
    return this.prisma.monitor.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
  }

  async get(user: AuthUser, id: string) {
    const monitor = await this.prisma.monitor.findFirst({ where: { id, userId: user.id } });
    if (!monitor) throw new NotFoundException("Monitor not found");
    return monitor;
  }

  async create(user: AuthUser, dto: CreateMonitorDto) {
    if (!user.verified) throw new ForbiddenException("Verify your email before adding monitors");
    await this.checkUrl(dto.url);
    return this.prisma.monitor.create({ data: { ...dto, userId: user.id } });
  }

  async update(user: AuthUser, id: string, dto: UpdateMonitorDto) {
    await this.get(user, id);
    if (dto.url !== undefined) await this.checkUrl(dto.url);
    return this.prisma.monitor.update({ where: { id }, data: dto });
  }

  async remove(user: AuthUser, id: string) {
    await this.get(user, id);
    await this.prisma.monitor.delete({ where: { id } });
  }

  private async checkUrl(url: string) {
    try {
      await assertPublicUrl(url);
    } catch (error) {
      if (error instanceof UrlNotAllowedError) throw new BadRequestException(error.message);
      throw error;
    }
  }
}
