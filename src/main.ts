import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module.js";
import { SESSION_COOKIE } from "./auth/session-cookie.js";
import type { Env } from "./config.js";

const app = await NestFactory.create(AppModule);
app.setGlobalPrefix("api");
app.enableShutdownHooks();

const docs = new DocumentBuilder().setTitle("Uptime Robot API").addCookieAuth(SESSION_COOKIE).build();
SwaggerModule.setup("api/docs", app, () => SwaggerModule.createDocument(app, docs));
await app.listen(app.get<ConfigService<Env, true>>(ConfigService).get("PORT", { infer: true }));
