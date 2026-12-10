import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { DataIntelDecisionDto } from "./decision.dto";
import { AdminTokenGuard } from "../../../common/guards/admin-token.guard";
import { DataIntelProposalsService } from "./proposals.service";
import type {
  DataIntelDecisionResult,
  DataIntelProposal,
} from "./proposal-types";

@ApiTags("data-intel")
@Controller("data-intel/proposals")
@UseGuards(AdminTokenGuard)
export class DataIntelProposalsController {
  constructor(
    private readonly proposalsService: DataIntelProposalsService,
  ) {}

  @Get()
  @ApiOperation({ summary: "List Data Intelligence editorial proposals" })
  list(): Promise<DataIntelProposal[]> {
    return this.proposalsService.getProposals();
  }

  @Post(":id/decision")
  @ApiOperation({
    summary:
      "Record a rejection; publishing is handled by the guarded auto-sync pipeline",
  })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiBody({ type: DataIntelDecisionDto })
  decide(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() dto: DataIntelDecisionDto,
  ): Promise<DataIntelDecisionResult> {
    return this.proposalsService.decide(
      id,
      dto.decision,
      dto.reviewerNote,
    );
  }
}
