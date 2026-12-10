import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpGameDataConnector } from "./http-game-data-connector";

@Injectable()
export class WarzoneConnector extends HttpGameDataConnector {
  readonly gameSlug = "warzone" as const;

  constructor(configService: ConfigService) {
    super(configService, "INTEL_SOURCE_WARZONE", "Warzone");
  }
}
