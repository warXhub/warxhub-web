import { Injectable, InternalServerErrorException } from "@nestjs/common";
import type { QueryResultRow } from "pg";
import { DatabaseService } from "../../../common/database/database.service";
import {
  REGISTERED_GAMES_FALLBACK,
  type GameCapabilities,
  type GameStatus,
  type RegisteredGame,
} from "./games.registry";

interface GameRegistryRow extends QueryResultRow {
  id: string;
  slug: string;
  name: string;
  schema_name: string;
  status: string;
  capabilities: unknown;
  sort_order: number;
}

function isGameStatus(value: string): value is GameStatus {
  return (
    value === "ACTIVE" ||
    value === "IN_DEVELOPMENT" ||
    value === "PLANNED" ||
    value === "DISABLED"
  );
}

function isGameCapabilities(value: unknown): value is GameCapabilities {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const capabilities = value as Record<string, unknown>;
  return (
    typeof capabilities.hasLoadouts === "boolean" &&
    typeof capabilities.hasMaps === "boolean" &&
    typeof capabilities.hasPatchRadar === "boolean" &&
    typeof capabilities.hasLegends === "boolean"
  );
}

@Injectable()
export class GamesService {
  constructor(private readonly databaseService: DatabaseService) {}

  async listGames(): Promise<readonly RegisteredGame[]> {
    if (!this.databaseService.isConfigured()) {
      return REGISTERED_GAMES_FALLBACK;
    }

    const result = await this.databaseService
      .getPool()
      .query<GameRegistryRow>(
        `SELECT id::text, slug, name, schema_name, status, capabilities, sort_order
         FROM core.games
         ORDER BY sort_order ASC, slug ASC`,
      );

    return result.rows.map((row) => {
      if (!isGameStatus(row.status) || !isGameCapabilities(row.capabilities)) {
        throw new InternalServerErrorException(
          "The core.games registry contains an invalid entry.",
        );
      }

      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        schemaName: row.schema_name,
        status: row.status,
        capabilities: row.capabilities,
        sortOrder: row.sort_order,
      };
    });
  }
}
