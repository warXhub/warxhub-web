import { Global, Module } from "@nestjs/common";
import { DatabaseService } from "./database.service";
import { SourceRightsService } from "../../modules/data-intel/source-rights.service";

@Global()
@Module({
  providers: [DatabaseService, SourceRightsService],
  exports: [DatabaseService, SourceRightsService],
})
export class DatabaseModule {}
