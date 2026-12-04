import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ["log", "warn", "error"] });
  app.enableCors({ origin: ["http://localhost:5173", "http://127.0.0.1:5173"] });
  await app.listen(3001);
  // eslint-disable-next-line no-console
  console.log("bus-monitor-backend jalan di http://localhost:3001");
}
bootstrap();
