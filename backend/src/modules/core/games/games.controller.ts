import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { RegisteredGame } from "./games.registry";
import { GamesService } from "./games.service";

@ApiTags("games")
@Controller("games")
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Get()
  @ApiOperation({ summary: "List registered WARxHUB games" })
  listGames(): Promise<readonly RegisteredGame[]> {
    return this.gamesService.listGames();
  }
}
