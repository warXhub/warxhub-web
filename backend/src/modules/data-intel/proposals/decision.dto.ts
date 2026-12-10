import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import {
  DATA_INTEL_DECISIONS,
  type DataIntelDecision,
} from "./proposal-types";

export class DataIntelDecisionDto {
  @IsIn(DATA_INTEL_DECISIONS)
  decision!: DataIntelDecision;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reviewerNote?: string;
}
