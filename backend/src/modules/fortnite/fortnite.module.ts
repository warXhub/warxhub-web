import { Module } from "@nestjs/common";
import { LiveCacheModule } from "../data-intel/cache/live-cache.module";
import { FortniteController } from "./fortnite.controller";
import { FortniteDomainRepository } from "./fortnite-domain.repository";
import { FortniteService } from "./fortnite.service";
import { FortniteStatsService } from "./fortnite-stats.service";

@Module({
  imports: [LiveCacheModule],
  controllers: [FortniteController],
  providers: [
    FortniteService,
    FortniteStatsService,
    FortniteDomainRepository,
  ],
  exports: [FortniteService],
})
export class FortniteModule {}
