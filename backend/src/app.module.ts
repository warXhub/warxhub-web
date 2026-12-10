import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { DatabaseModule } from "./common/database/database.module";
import { CodModule } from "./modules/cod/cod.module";
import { CoreModule } from "./modules/core/core.module";
import { DataIntelModule } from "./modules/data-intel/data-intel.module";
import { ApexModule } from "./modules/apex/apex.module";
import { BfModule } from "./modules/bf/bf.module";
import { FortniteModule } from "./modules/fortnite/fortnite.module";
import { HealthModule } from "./modules/health/health.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    HealthModule,
    CoreModule,
    CodModule,
    BfModule,
    ApexModule,
    FortniteModule,
    DataIntelModule,
  ],
})
export class AppModule {}
