import 'dotenv/config';

// 配置全局代理
import { bootstrap as globalAgentBootstrap } from 'global-agent';

// 强制设置代理环境变量
if (!process.env.GLOBAL_AGENT_HTTP_PROXY && process.env.HTTP_PROXY) {
  process.env.GLOBAL_AGENT_HTTP_PROXY = process.env.HTTP_PROXY;
}
if (!process.env.GLOBAL_AGENT_HTTPS_PROXY && process.env.HTTPS_PROXY) {
  process.env.GLOBAL_AGENT_HTTPS_PROXY = process.env.HTTPS_PROXY;
}

if (process.env.HTTP_PROXY || process.env.HTTPS_PROXY) {
  globalAgentBootstrap();
  console.log('Global agent initialized with proxy:');
  console.log('  HTTP_PROXY:', process.env.HTTP_PROXY);
  console.log('  HTTPS_PROXY:', process.env.HTTPS_PROXY);
  console.log('  GLOBAL_AGENT_HTTP_PROXY:', process.env.GLOBAL_AGENT_HTTP_PROXY);
  console.log('  GLOBAL_AGENT_HTTPS_PROXY:', process.env.GLOBAL_AGENT_HTTPS_PROXY);
}

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Reflector } from '@nestjs/core';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TimeoutInterceptor } from './common/interceptors/timeout.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // 配置静态文件服务
  (app as any).useStaticAssets(join(__dirname, '..', 'public'), {
    prefix: '/public/',
  });

  // Global API prefix
  app.setGlobalPrefix('api');

  // Env
  const port = Number(process.env.PORT || 4000);
  const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim());

  // Request logging
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const ms = Date.now() - start;
      // eslint-disable-next-line no-console
      console.log(`${req.method} ${req.originalUrl || req.url} ${res.statusCode} - ${ms}ms`);
    });
    next();
  });

  // CORS whitelist
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  });

  // Global validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Global interceptors
  const reflector = app.get(Reflector);
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new TimeoutInterceptor(reflector, 30000), // 30秒超时
    new ResponseInterceptor(reflector),
  );

  // Global exception filters
  app.useGlobalFilters(
    new GlobalExceptionFilter(),
    new HttpExceptionFilter(),
  );

  // Swagger docs
  const config = new DocumentBuilder()
    .setTitle('MGChat API')
    .setDescription('API documentation for MGChat backend')
    .setVersion('1.0.0')
    .build();
  const document = SwaggerModule.createDocument(app as any, config);
  SwaggerModule.setup('docs', app as any, document);

  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`NestJS backend is running on http://localhost:${port}`);
  // eslint-disable-next-line no-console
  console.log(`Swagger docs available at http://localhost:${port}/docs`);
}
bootstrap();