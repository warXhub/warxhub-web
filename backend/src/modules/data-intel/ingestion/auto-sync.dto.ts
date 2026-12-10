import { IsIn, IsOptional } from "class-validator";
import {
  type IntelGameSlug,
} from "../connectors/game-data-connector";

const gameSlugs: readonly IntelGameSlug[] = [
  "warzone",
  "bf6",
  "apex",
  "fortnite",
];

export class AutoSyncDto {
  @IsOptional()
  @IsIn(gameSlugs)
  gameSlug?: IntelGameSlug;
}
