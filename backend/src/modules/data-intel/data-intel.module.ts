import { Module } from "@nestjs/common";
import { AdminTokenGuard } from "../../common/guards/admin-token.guard";
import { FortniteModule } from "../fortnite/fortnite.module";
import { LiveCacheModule } from "./cache/live-cache.module";
import { DataIntelController } from "./data-intel.controller";
import { DataIntelService } from "./data-intel.service";
import { ApiFortniteLiveController } from "./connectors/api-fortnite-live.controller";
import { ApiFortniteConnector } from "./connectors/api-fortnite.connector";
import { ApiFortniteLiveService } from "./connectors/api-fortnite-live.service";
import { ApexConnector } from "./connectors/apex.connector";
import { Bf6Connector } from "./connectors/bf6.connector";
import { FortniteConnector } from "./connectors/fortnite.connector";
import { WarzoneConnector } from "./connectors/warzone.connector";
import { AutoSyncService } from "./ingestion/auto-sync.service";
import { AutoPipelineRepository } from "./publishing/auto-pipeline.repository";
import { DataIntelProposalsController } from "./proposals/proposals.controller";
import { DataIntelProposalsService } from "./proposals/proposals.service";
import { SourceRightsService } from "./source-rights.service";

@Module({
  imports: [FortniteModule, LiveCacheModule],
  controllers: [
    DataIntelController,
    DataIntelProposalsController,
    ApiFortniteLiveController,
  ],
  providers: [
    DataIntelService,
    DataIntelProposalsService,
    AutoSyncService,
    ApiFortniteConnector,
    ApiFortniteLiveService,
    AutoPipelineRepository,
    SourceRightsService,
    AdminTokenGuard,
    WarzoneConnector,
    Bf6Connector,
    ApexConnector,
    FortniteConnector,
  ],
})
export class DataIntelModule {}
