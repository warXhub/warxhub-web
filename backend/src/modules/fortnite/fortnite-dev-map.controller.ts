import {
  Controller,
  Get,
  NotFoundException,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";
import { FortniteIslandMapService } from "./fortnite-island-map.service";
import {
  canServeLocalPreview,
  isAllowedMapImageUrl,
  isLocalAddress,
} from "./fortnite-map-local-preview";

/**
 * LOCAL DEVELOPMENT ONLY. Requires NODE_ENV=development, the explicit opt-in
 * FORTNITE_MAP_LOCAL_PREVIEW=true and a loopback request. Returns 404 otherwise
 * so the route is indistinguishable from a missing one outside development.
 */
@Controller("dev/fortnite")
export class FortniteDevMapController {
  constructor(
    private readonly service: FortniteIslandMapService,
    private readonly configService: ConfigService,
  ) {}

  private allowed(request: Request): boolean {
    return canServeLocalPreview({
      nodeEnv: process.env.NODE_ENV,
      previewFlag: this.configService.get<string>("FORTNITE_MAP_LOCAL_PREVIEW"),
      isLocalRequest: isLocalAddress(request.ip ?? request.socket.remoteAddress),
    });
  }

  @Get("island-map")
  async preview(@Req() request: Request) {
    if (!this.allowed(request)) throw new NotFoundException();
    return this.service.getLocalPreview();
  }

  @Get("island-map/image")
  async image(
    @Req() request: Request,
    @Res() response: Response,
    @Query("variant") variantRaw?: string,
  ): Promise<void> {
    if (!this.allowed(request)) throw new NotFoundException();
    const variant = variantRaw === "de" ? "de" : "blank";
    const resolved = await this.service.getLocalPreviewImageUrl(variant);
    if (!isAllowedMapImageUrl(resolved.url)) throw new NotFoundException();
    const image = await this.service.fetchProviderImage(resolved.url);
    response.setHeader("Content-Type", image.contentType);
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Content-Disposition", `inline; filename="${resolved.suggestedName}"`);
    response.send(image.bytes);
  }
}