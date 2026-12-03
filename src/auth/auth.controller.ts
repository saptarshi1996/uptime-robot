import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { stringifySetCookie } from "cookie";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Env } from "../config.js";
import { EmailDto, LoginDto, RegisterDto, ResetPasswordDto, TokenDto } from "./auth.dto.js";
import { AuthService, type AuthUser, SESSION_MS } from "./auth.service.js";
import { readSessionToken, SESSION_COOKIE } from "./session-cookie.js";
import { CurrentUser, SessionGuard } from "./session.guard.js";

// Requests allowed per minute from one address.
const limit = (count: number) => Throttle({ default: { limit: count, ttl: 60_000 } });

// Replies are the same whether or not the account exists.
const CHECK_EMAIL = { message: "If that address can be used, we have sent it an email." };

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @ApiAcceptedResponse()
  @ApiTooManyRequestsResponse()
  @Post("register")
  @HttpCode(202)
  @UseGuards(ThrottlerGuard)
  @limit(5)
  async register(@Body() body: RegisterDto) {
    await this.auth.register(body);
    return CHECK_EMAIL;
  }

  @ApiAcceptedResponse()
  @ApiTooManyRequestsResponse()
  @Post("resend-verification")
  @HttpCode(202)
  @UseGuards(ThrottlerGuard)
  @limit(3)
  async resend(@Body() body: EmailDto) {
    await this.auth.resendVerification(body.email);
    return CHECK_EMAIL;
  }

  @ApiNoContentResponse()
  @ApiBadRequestResponse()
  @Post("verify")
  @HttpCode(204)
  async verify(@Body() body: TokenDto) {
    await this.auth.verify(body.token);
  }

  @ApiOkResponse()
  @ApiUnauthorizedResponse()
  @ApiTooManyRequestsResponse()
  @Post("login")
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @limit(10)
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: ServerResponse) {
    const { sessionToken, user } = await this.auth.login(body);
    this.setSessionCookie(response, sessionToken, SESSION_MS / 1000);
    return user;
  }

  @ApiNoContentResponse()
  @Post("logout")
  @HttpCode(204)
  async logout(@Req() request: IncomingMessage, @Res({ passthrough: true }) response: ServerResponse) {
    const token = readSessionToken(request);
    if (token) await this.auth.logout(token);
    this.setSessionCookie(response, "", 0);
  }

  @ApiCookieAuth(SESSION_COOKIE)
  @ApiOkResponse()
  @ApiUnauthorizedResponse()
  @Get("me")
  @UseGuards(SessionGuard)
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @ApiAcceptedResponse()
  @ApiTooManyRequestsResponse()
  @Post("forgot-password")
  @HttpCode(202)
  @UseGuards(ThrottlerGuard)
  @limit(3)
  async forgotPassword(@Body() body: EmailDto) {
    await this.auth.forgotPassword(body.email);
    return CHECK_EMAIL;
  }

  @ApiNoContentResponse()
  @ApiBadRequestResponse()
  @Post("reset-password")
  @HttpCode(204)
  async resetPassword(@Body() body: ResetPasswordDto) {
    await this.auth.resetPassword(body);
  }

  private setSessionCookie(response: ServerResponse, value: string, maxAge: number) {
    response.setHeader(
      "Set-Cookie",
      stringifySetCookie({
        name: SESSION_COOKIE,
        value,
        maxAge,
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: this.config.get("APP_URL", { infer: true }).startsWith("https:"),
      }),
    );
  }
}
