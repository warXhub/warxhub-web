import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpGameDataConnector } from "./http-game-data-connector";

@Injectable()
export class Bf6Connector extends HttpGameDataConnector {
  readonly gameSlug = "bf6" as const;

  constructor(configService: ConfigService) {
    super(configService, "INTEL_SOURCE_BF6", "Battlefield 6");
  }
}
