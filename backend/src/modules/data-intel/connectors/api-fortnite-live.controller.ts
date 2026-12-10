import { BadRequestException, Controller, Get, Param, Query } from "@nestjs/common";
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from "@nestjs/swagger";
import { ApiFortniteLiveService } from "./api-fortnite-live.service";

@ApiTags("Fortnite live source")
@Controller("games/fortnite")
export class ApiFortniteLiveController {
  constructor(private readonly apiFortniteLiveService: ApiFortniteLiveService) {}

  @Get("map")
  @ApiOperation({ summary: "Get cached Fortnite map bounds and POIs" })
  @ApiQuery({ name: "mode", required: false, type: String })
  map(@Query("mode") mode?: string) {
    return this.apiFortniteLiveService.getMap(mode);
  }

  @Get("weapons")
  @ApiOperation({ summary: "Get current weapons from the Fortnite live source" })
  @ApiQuery({ name: "type", required: false, type: String })
  @ApiQuery({ name: "rarity", required: false, type: String })
  @ApiQuery({ name: "search", required: false, type: String })
  weapons(
    @Query("type") type?: string,
    @Query("rarity") rarity?: string,
    @Query("search") search?: string,
  ) {
    return this.apiFortniteLiveService.getWeapons({ type, rarity, search });
  }

  @Get("shop")
  @ApiOperation({ summary: "Get filtered Fortnite item shop offers" })
  @ApiQuery({ name: "type", required: false, type: String })
  @ApiQuery({ name: "rarity", required: false, type: String })
  @ApiQuery({ name: "section", required: false, type: String })
  @ApiQuery({ name: "search", required: false, type: String })
  @ApiQuery({ name: "lang", required: false, type: String })
  shop(
    @Query("type") type?: string,
    @Query("rarity") rarity?: string,
    @Query("section") section?: string,
    @Query("search") search?: string,
    @Query("lang") lang?: string,
  ) {
    return this.apiFortniteLiveService.getShop({
      type,
      rarity,
      section,
      search,
      lang,
    });
  }

  @Get("battlepass")
  @ApiOperation({ summary: "Get the current Fortnite Battle Pass" })
  @ApiQuery({ name: "lang", required: false, type: String })
  battlePass(@Query("lang") lang?: string) {
    return this.apiFortniteLiveService.getBattlePass(lang);
  }

  @Get("cosmetics")
  @ApiOperation({ summary: "Get a normalized Fortnite cosmetics catalog" })
  @ApiQuery({ name: "search", required: false, type: String })
  cosmetics(@Query("search") search?: string) {
    return this.apiFortniteLiveService.getCosmetics(search);
  }

  @Get("cosmetics/:id")
  @ApiOperation({ summary: "Get a normalized Fortnite cosmetic by id" })
  @ApiParam({ name: "id", type: String })
  cosmetic(@Param("id") id: string) {
    return this.apiFortniteLiveService.getCosmetic(id);
  }

  @Get("player-stats")
  @ApiOperation({ summary: "Get seasonal Fortnite player and ranked stats" })
  @ApiQuery({ name: "displayName", required: false, type: String })
  @ApiQuery({ name: "accountId", required: false, type: String })
  playerStats(
    @Query("displayName") displayName?: string,
    @Query("accountId") accountId?: string,
  ) {
    if (displayName === undefined && accountId === undefined) {
      throw new BadRequestException("displayName or accountId is required.");
    }
    return this.apiFortniteLiveService.getPlayerStats({
      displayName,
      accountId,
    });
  }

  @Get("replays/:matchId")
  @ApiOperation({ summary: "Get normalized Fortnite replay analysis" })
  @ApiParam({ name: "matchId", type: String })
  replay(@Param("matchId") matchId: string) {
    return this.apiFortniteLiveService.getReplay(matchId);
  }

  @Get("events")
  @ApiOperation({ summary: "Get global Fortnite events and an optional leaderboard" })
  @ApiQuery({ name: "eventId", required: false, type: String })
  events(@Query("eventId") eventId?: string) {
    return this.apiFortniteLiveService.getEvents(eventId);
  }
}
