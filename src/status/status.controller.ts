import { Body, Controller, Delete, Get, HttpCode, Param, Put, UseGuards } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { AuthUser } from "../auth/auth.service.js";
import { SESSION_COOKIE } from "../auth/session-cookie.js";
import { CurrentUser, SessionGuard } from "../auth/session.guard.js";
import { StatusPageDto } from "./status.dto.js";
import { StatusService } from "./status.service.js";

@ApiTags("status")
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse()
@Controller("status-page")
@UseGuards(SessionGuard)
export class StatusPageController {
  constructor(private readonly status: StatusService) {}

  @ApiOkResponse()
  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.status.get(user);
  }

  @ApiOkResponse()
  @ApiBadRequestResponse()
  @ApiConflictResponse()
  @ApiNotFoundResponse()
  @Put()
  put(@CurrentUser() user: AuthUser, @Body() body: StatusPageDto) {
    return this.status.put(user, body);
  }

  @ApiNoContentResponse()
  @Delete()
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser) {
    return this.status.remove(user);
  }
}

// Public, no login. Rate limited per address.
@ApiTags("status")
@Controller("status")
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 60, ttl: 60_000 } })
export class PublicStatusController {
  constructor(private readonly status: StatusService) {}

  @ApiOkResponse()
  @ApiNotFoundResponse()
  @ApiTooManyRequestsResponse()
  @Get(":slug")
  get(@Param("slug") slug: string) {
    return this.status.publicPage(slug.toLowerCase());
  }
}
