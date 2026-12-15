import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import {
  FortniteDomainRepository,
  type FortniteSchemaSummary,
} from "./fortnite-domain.repository";
import { FortniteIslandMapService } from "./fortnite-island-map.service";
import type { FortniteIslandMapResponse } from "./fortnite-map.types";
import { FortniteService } from "./fortnite.service";
import { FortniteStatsService } from "./fortnite-stats.service";
import type {
  FortniteMetaResponse,
  FortnitePlayerStatsResponse,
} from "./fortnite.types";

@ApiTags("fortnite")
@Controller("games/fortnite")
export class FortniteController {
  constructor(
    private readonly fortniteService: FortniteService,
    private readonly fortniteStatsService: FortniteStatsService,
    private readonly fortniteDomainRepository: FortniteDomainRepository,
    private readonly fortniteIslandMapService: FortniteIslandMapService,
  ) {}

  @Get("meta")
  @ApiOperation({ summary: "Get the current published Fortnite map and BR news" })
  meta(): Promise<FortniteMetaResponse> {
    return this.fortniteService.getMeta();
  }

  @Get("island-map")
  @ApiOperation({
    summary:
      "Get the real Fortnite island map (rights-gated, central release switch)",
  })
  islandMap(): Promise<FortniteIslandMapResponse> {
    return this.fortniteIslandMapService.getIslandMap();
  }

  @Get("schema-summary")
  @ApiOperation({
    summary: "Get row counts for the Fortnite domain tables",
  })
  schemaSummary(): Promise<FortniteSchemaSummary> {
    return this.fortniteDomainRepository.getSchemaSummary();
  }

  @Get("stats")
  @ApiOperation({ summary: "Look up Fortnite Battle Royale player stats" })
  @ApiQuery({ name: "name", required: true, type: String })
  @ApiQuery({
    name: "accountType",
    required: false,
    enum: ["epic", "psn", "xbl"],
  })
  stats(
    @Query("name") name: unknown,
    @Query("accountType") accountType: unknown,
  ): Promise<FortnitePlayerStatsResponse> {
    return this.fortniteStatsService.getPlayerStats(name, accountType);
  }
}
