import { Module } from "@nestjs/common";
import { ApexController } from "./apex.controller";

@Module({
  controllers: [ApexController],
})
export class ApexModule {}
