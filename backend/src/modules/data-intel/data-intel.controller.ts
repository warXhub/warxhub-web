import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AdminTokenGuard } from "../../common/guards/admin-token.guard";
import {
  LiveCacheService,
  type LiveCacheStats,
} from "./cache/live-cache.service";
import {
  DataIntelService,
  type DataIntelStatus,
} from "./data-intel.service";
import { AutoSyncDto } from "./ingestion/auto-sync.dto";
import { AutoSyncService } from "./ingestion/auto-sync.service";
import type { AutoSyncResult } from "./publishing/pipeline-types";
import {
  SourceRightsService,
  type SourceRightsRecord,
} from "./source-rights.service";

@ApiTags("data-intel")
@Controller("data-intel")
@UseGuards(AdminTokenGuard)
export class DataIntelController {
  constructor(
    private readonly dataIntelService: DataIntelService,
    private readonly autoSyncService: AutoSyncService,
    private readonly sourceRightsService: SourceRightsService,
    private readonly liveCacheService: LiveCacheService,
  ) {}

  @Get("status")
  @ApiOperation({ summary: "Get Data Intelligence operating and source status" })
  status(): Promise<DataIntelStatus> {
    return this.dataIntelService.getStatus();
  }

  @Get("sources")
  @ApiOperation({ summary: "List registered data sources and rights status" })
  sources(): Promise<SourceRightsRecord[]> {
    return this.sourceRightsService.getSources();
  }

  @Get("cache-status")
  @ApiOperation({ summary: "Get active volatile live-cache entries" })
  cacheStatus(): LiveCacheStats {
    return this.liveCacheService.getStats();
  }

  @Post("sync")
  @ApiOperation({
    summary: "Run the guarded automatic sync for one or all registered games",
  })
  @ApiBody({ type: AutoSyncDto })
  sync(@Body() dto: AutoSyncDto): Promise<AutoSyncResult> {
    return this.autoSyncService.runAutoSync(dto.gameSlug);
  }
}
