import { Module } from "@nestjs/common";
import { BfController } from "./bf.controller";

@Module({
  controllers: [BfController],
})
export class BfModule {}
