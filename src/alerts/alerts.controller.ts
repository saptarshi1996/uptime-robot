import { Body, Controller, Get, HttpCode, Post, Put, UseGuards } from "@nestjs/common";
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import type { AuthUser } from "../auth/auth.service.js";
import { SESSION_COOKIE } from "../auth/session-cookie.js";
import { CurrentUser, SessionGuard } from "../auth/session.guard.js";
import { WebhookDto } from "./alerts.dto.js";
import { AlertsService } from "./alerts.service.js";

@ApiTags("alerts")
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse()
@Controller("alerts/webhook")
@UseGuards(SessionGuard)
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @ApiOkResponse()
  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.alerts.get(user);
  }

  @ApiOkResponse()
  @ApiBadRequestResponse()
  @Put()
  set(@CurrentUser() user: AuthUser, @Body() body: WebhookDto) {
    return this.alerts.set(user, body.url);
  }

  @ApiNoContentResponse()
  @ApiBadRequestResponse()
  @ApiBadGatewayResponse()
  @Post("test")
  @HttpCode(204)
  test(@CurrentUser() user: AuthUser) {
    return this.alerts.test(user);
  }
}
