// Muat backend/.env ke process.env SEBELUM AppModule diimpor —
// tj.constants.ts membaca process.env saat diimpor, jadi .env harus sudah
// termuat di sini. ConfigModule saja tidak cukup: ia memuat .env setelah
// impor selesai (dan forRoot di @nestjs/config v12 bersifat async).
// Harus jadi impor pertama di file ini (side-effect import dievaluasi urut).
import "dotenv/config";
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
