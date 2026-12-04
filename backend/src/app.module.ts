import { Module } from "@nestjs/common";
import { TjModule } from "./tj/tj.module";

@Module({
  imports: [TjModule],
})
export class AppModule {}
