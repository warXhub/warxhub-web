import { Module } from "@nestjs/common";
import { CodController } from "./cod.controller";
import { CodService } from "./cod.service";

@Module({
  controllers: [CodController],
  providers: [CodService],
})
export class CodModule {}
