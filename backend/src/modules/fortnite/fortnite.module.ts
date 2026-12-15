import { Module } from "@nestjs/common";
import { SourceRightsService } from "../data-intel/source-rights.service";
import { LiveCacheModule } from "../data-intel/cache/live-cache.module";
import { FortniteController } from "./fortnite.controller";
import { FortniteDevMapController } from "./fortnite-dev-map.controller";
import { FortniteDomainRepository } from "./fortnite-domain.repository";
import { FortniteIslandMapService } from "./fortnite-island-map.service";
import {
  FORTNITE_MAP_PROVIDER,
  FortniteApiComMapProvider,
} from "./fortnite-map.provider";
import { FortniteService } from "./fortnite.service";
import { FortniteStatsService } from "./fortnite-stats.service";

@Module({
  imports: [LiveCacheModule],
  controllers: [FortniteController, FortniteDevMapController],
  providers: [
    FortniteService,
    FortniteStatsService,
    FortniteDomainRepository,
    SourceRightsService,
    FortniteApiComMapProvider,
    {
      provide: FORTNITE_MAP_PROVIDER,
      useExisting: FortniteApiComMapProvider,
    },
    FortniteIslandMapService,
  ],
  exports: [FortniteService, FortniteIslandMapService],
})
export class FortniteModule {}

