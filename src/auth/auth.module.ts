import { Module } from "@nestjs/common";
import { ThrottlerModule } from "@nestjs/throttler";
import { MailModule } from "../mail/mail.module.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { SessionGuard } from "./session.guard.js";

@Module({
  imports: [MailModule, ThrottlerModule.forRoot([{ limit: 10, ttl: 60_000 }])],
  controllers: [AuthController],
  providers: [AuthService, SessionGuard],
  exports: [AuthService, SessionGuard],
})
export class AuthModule {}
