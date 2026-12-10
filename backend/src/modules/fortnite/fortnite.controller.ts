import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import {
  FortniteDomainRepository,
  type FortniteSchemaSummary,
} from "./fortnite-domain.repository";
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
  ) {}

  @Get("meta")
  @ApiOperation({ summary: "Get the current published Fortnite map and BR news" })
  meta(): FortniteMetaResponse {
    return this.fortniteService.getMeta();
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
