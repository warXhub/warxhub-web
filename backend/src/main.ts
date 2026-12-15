import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";
import { ResponseInterceptor } from "./common/interceptors/response.interceptor";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.enableShutdownHooks();
  app.use((request: Request, _response: Response, next: NextFunction): void => {
    request.requestId = randomUUID();
    next();
  });
  app.setGlobalPrefix("api/v1");
  app.enableCors({
    origin: (
      configService.get<string>("CORS_ORIGIN") ??
      "http://localhost:3000,http://127.0.0.1:3000"
    )
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
    methods: "GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS",
    allowedHeaders: "Content-Type, Accept, Authorization, x-admin-token, x-warxhub-csrf",
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle("WARxHUB API")
    .setDescription("WARxHUB REST API")
    .setVersion("1")
    .addServer("/api/v1")
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("api/docs", app, swaggerDocument);

  const port = Number(configService.get<string>("PORT") ?? "4000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  await app.listen(port);
}

bootstrap().catch((error: unknown) => {
  console.error("Failed to start the WARxHUB API.", error);
  process.exitCode = 1;
});
