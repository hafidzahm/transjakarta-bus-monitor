import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TjModule } from "./tj/tj.module";

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), TjModule],
})
export class AppModule {}
