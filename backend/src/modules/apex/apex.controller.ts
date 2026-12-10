import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  createGameMetaPlaceholder,
  type GameMetaPlaceholder,
} from "../game-meta-placeholder";

@ApiTags("apex")
@Controller("games/apex")
export class ApexController {
  @Get("meta")
  @ApiOperation({ summary: "Get Apex Legends META availability status" })
  meta(): GameMetaPlaceholder {
    return createGameMetaPlaceholder("apex");
  }
}
