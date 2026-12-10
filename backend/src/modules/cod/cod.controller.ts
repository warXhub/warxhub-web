import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  CodService,
  type ValidatedWarzoneShare,
} from "./cod.service";
import { ValidateShareDto } from "./validate-share.dto";
import type { MetaWeapon, WarzoneMetaCatalog } from "./warzone-meta.seed";

@ApiTags("warzone")
@Controller("games/warzone")
export class CodController {
  constructor(private readonly codService: CodService) {}

  @Get("meta")
  @ApiOperation({ summary: "Get the curated Warzone META starter catalog" })
  warzoneMeta(): WarzoneMetaCatalog {
    return this.codService.getWarzoneMeta();
  }

  @Get("weapons/:slug")
  @ApiOperation({ summary: "Get a Warzone weapon and its editorial builds" })
  warzoneWeapon(@Param("slug") slug: string): MetaWeapon {
    return this.codService.getWarzoneWeapon(slug);
  }

  @Post("builds/validate-share")
  @ApiOperation({ summary: "Validate a guest Warzone build share payload" })
  @ApiBody({ type: ValidateShareDto })
  validateShare(
    @Body() payload: ValidateShareDto,
  ): ValidatedWarzoneShare {
    return this.codService.validateWarzoneShare(payload);
  }

  @Get("patches/latest-impacts")
  @ApiOperation({ summary: "Get the latest Warzone patch impacts" })
  latestImpacts(): [] {
    return [];
  }
}
