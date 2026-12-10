import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpGameDataConnector } from "./http-game-data-connector";

@Injectable()
export class ApexConnector extends HttpGameDataConnector {
  readonly gameSlug = "apex" as const;

  constructor(configService: ConfigService) {
    super(configService, "INTEL_SOURCE_APEX", "Apex Legends");
  }
}
