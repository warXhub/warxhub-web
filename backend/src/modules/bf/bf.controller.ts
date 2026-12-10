import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  createGameMetaPlaceholder,
  type GameMetaPlaceholder,
} from "../game-meta-placeholder";

@ApiTags("battlefield")
@Controller("games/bf6")
export class BfController {
  @Get("meta")
  @ApiOperation({ summary: "Get Battlefield 6 META availability status" })
  meta(): GameMetaPlaceholder {
    return createGameMetaPlaceholder("bf6");
  }
}
