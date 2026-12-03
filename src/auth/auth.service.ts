import { BadRequestException, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import argon2 from "argon2";
import type { Env } from "../config.js";
import type { TokenType, User } from "../generated/prisma/client.js";
import { MailService } from "../mail/mail.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { LoginDto, RegisterDto, ResetPasswordDto } from "./auth.dto.js";
import { createToken, hashToken } from "./tokens.js";

const HOUR = 60 * 60 * 1000;
export const SESSION_MS = 30 * 24 * HOUR;

export type AuthUser = { id: string; email: string; verified: boolean };

const toAuthUser = (user: User): AuthUser => ({
  id: user.id,
  email: user.email,
  verified: user.emailVerifiedAt !== null,
});

@Injectable()
export class AuthService {
  // Checked when no account matches, so both cases take about as long.
  private readonly dummyHash = argon2.hash(createToken());

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async register({ email, password }: RegisterDto) {
    const passwordHash = await argon2.hash(password);
    const existing = await this.prisma.user.findUnique({ where: { email } });

    if (existing?.emailVerifiedAt) {
      await this.mail.send({
        to: email,
        subject: "You already have an account",
        text: `Someone tried to register with this address. To log in or reset your password, go to ${this.url("/login")}`,
      });
      return;
    }

    const user = await this.prisma.user.upsert({
      where: { email },
      create: { email, passwordHash },
      update: { passwordHash },
    });
    await this.sendVerification(user);
  }

  async resendVerification(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && !user.emailVerifiedAt) await this.sendVerification(user);
  }

  async verify(token: string) {
    const userId = await this.consumeToken(token, "VERIFY_EMAIL");
    await this.prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  }

  async login({ email, password }: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const matches = await argon2.verify(user?.passwordHash ?? (await this.dummyHash), password);
    if (!user || !matches) throw new UnauthorizedException("Wrong email or password");

    const sessionToken = createToken();
    await this.prisma.session.create({
      data: {
        id: hashToken(sessionToken),
        userId: user.id,
        expiresAt: new Date(Date.now() + SESSION_MS),
      },
    });
    return { sessionToken, user: toAuthUser(user) };
  }

  async findSessionUser(sessionToken: string): Promise<AuthUser | null> {
    const session = await this.prisma.session.findUnique({
      where: { id: hashToken(sessionToken) },
      include: { user: true },
    });
    if (!session || session.expiresAt <= new Date()) return null;
    return toAuthUser(session.user);
  }

  async logout(sessionToken: string) {
    await this.prisma.session.deleteMany({ where: { id: hashToken(sessionToken) } });
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;

    const token = await this.issueToken(user.id, "RESET_PASSWORD", HOUR);
    await this.mail.send({
      to: user.email,
      subject: "Reset your password",
      text: `Choose a new password within 1 hour:\n${this.url(`/reset-password?token=${token}`)}\n\nIf you did not ask for this, ignore this email.`,
    });
  }

  async resetPassword({ token, password }: ResetPasswordDto) {
    const passwordHash = await argon2.hash(password);
    const userId = await this.consumeToken(token, "RESET_PASSWORD");
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });

    await this.prisma.$transaction([
      // Using the emailed link also proves the address belongs to them.
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash, emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
      }),
      this.prisma.session.deleteMany({ where: { userId } }),
      this.prisma.token.deleteMany({ where: { userId } }),
    ]);
  }

  private async sendVerification(user: User) {
    const token = await this.issueToken(user.id, "VERIFY_EMAIL", 24 * HOUR);
    await this.mail.send({
      to: user.email,
      subject: "Verify your email",
      text: `Confirm your address within 24 hours:\n${this.url(`/verify?token=${token}`)}\n\nIf you did not sign up, ignore this email.`,
    });
  }

  // One live token per user and type: a new one replaces the old.
  private async issueToken(userId: string, type: TokenType, lifetimeMs: number) {
    const token = createToken();
    const data = { tokenHash: hashToken(token), expiresAt: new Date(Date.now() + lifetimeMs) };
    await this.prisma.token.upsert({
      where: { userId_type: { userId, type } },
      create: { userId, type, ...data },
      update: data,
    });
    return token;
  }

  private async consumeToken(token: string, type: TokenType) {
    const where = { tokenHash: hashToken(token), type, expiresAt: { gt: new Date() } };
    const found = await this.prisma.token.findFirst({ where });
    // The delete count makes sure only one request can use the token.
    const used = found && (await this.prisma.token.deleteMany({ where: { ...where, id: found.id } })).count;
    if (!used) throw new BadRequestException("This link is invalid or has expired");
    return found.userId;
  }

  private url(path: string) {
    return new URL(path, this.config.get("APP_URL", { infer: true })).toString();
  }
}
