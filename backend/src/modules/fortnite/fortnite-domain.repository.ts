import { Injectable } from "@nestjs/common";
import type { QueryResultRow } from "pg";
import { DatabaseService } from "../../common/database/database.service";

export const FORTNITE_DOMAIN_TABLES = [
  "seasons",
  "game_modes",
  "weapons",
  "weapon_stats",
  "weapon_mods",
  "maps",
  "map_versions",
  "map_pois",
  "creative_islands",
  "island_metrics",
] as const;

export type FortniteDomainTable = (typeof FORTNITE_DOMAIN_TABLES)[number];

export interface FortniteSchemaSummary {
  databaseConfigured: boolean;
  tables: Record<FortniteDomainTable, number>;
  totalRecords: number;
}

interface FortniteDomainCountRow extends QueryResultRow {
  table_name: string;
  row_count: string;
}

const emptyCounts = (): Record<FortniteDomainTable, number> => ({
  seasons: 0,
  game_modes: 0,
  weapons: 0,
  weapon_stats: 0,
  weapon_mods: 0,
  maps: 0,
  map_versions: 0,
  map_pois: 0,
  creative_islands: 0,
  island_metrics: 0,
});

function isFortniteDomainTable(value: string): value is FortniteDomainTable {
  return FORTNITE_DOMAIN_TABLES.some((table) => table === value);
}

@Injectable()
export class FortniteDomainRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async getSchemaSummary(): Promise<FortniteSchemaSummary> {
    const tables = emptyCounts();
    if (!this.databaseService.isConfigured()) {
      return {
        databaseConfigured: false,
        tables,
        totalRecords: 0,
      };
    }

    const result = await this.databaseService
      .getPool()
      .query<FortniteDomainCountRow>(
        `SELECT 'seasons'::text AS table_name, count(*)::text AS row_count
           FROM game_fortnite.seasons
         UNION ALL
         SELECT 'game_modes', count(*)::text FROM game_fortnite.game_modes
         UNION ALL
         SELECT 'weapons', count(*)::text FROM game_fortnite.weapons
         UNION ALL
         SELECT 'weapon_stats', count(*)::text FROM game_fortnite.weapon_stats
         UNION ALL
         SELECT 'weapon_mods', count(*)::text FROM game_fortnite.weapon_mods
         UNION ALL
         SELECT 'maps', count(*)::text FROM game_fortnite.maps
         UNION ALL
         SELECT 'map_versions', count(*)::text FROM game_fortnite.map_versions
         UNION ALL
         SELECT 'map_pois', count(*)::text FROM game_fortnite.map_pois
         UNION ALL
         SELECT 'creative_islands', count(*)::text
           FROM game_fortnite.creative_islands
         UNION ALL
         SELECT 'island_metrics', count(*)::text
           FROM game_fortnite.island_metrics`,
      );

    for (const row of result.rows) {
      if (!isFortniteDomainTable(row.table_name)) {
        throw new Error(
          `Unknown Fortnite domain table in summary result: ${row.table_name}.`,
        );
      }
      const count = Number(row.row_count);
      if (!Number.isSafeInteger(count) || count < 0) {
        throw new Error(
          `Invalid row count for Fortnite domain table ${row.table_name}.`,
        );
      }
      tables[row.table_name] = count;
    }

    return {
      databaseConfigured: true,
      tables,
      totalRecords: Object.values(tables).reduce(
        (total, count) => total + count,
        0,
      ),
    };
  }
}
