import { Module } from "@nestjs/common";
import { ThrottlerModule } from "@nestjs/throttler";
import { AuthModule } from "../auth/auth.module.js";
import { PublicStatusController, StatusPageController } from "./status.controller.js";
import { StatusService } from "./status.service.js";

@Module({
  imports: [AuthModule, ThrottlerModule.forRoot([{ limit: 60, ttl: 60_000 }])],
  controllers: [StatusPageController, PublicStatusController],
  providers: [StatusService],
})
export class StatusModule {}
