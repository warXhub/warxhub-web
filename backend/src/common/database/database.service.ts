import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Pool } from "pg";

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;
  private readonly configured: boolean;

  constructor(configService: ConfigService) {
    const connectionString = configService.get<string>("DATABASE_URL");
    this.configured =
      typeof connectionString === "string" && connectionString.trim().length > 0;
    this.pool = new Pool({
      ...(this.configured ? { connectionString } : {}),
    });
  }

  isConfigured(): boolean {
    return this.configured;
  }

  getPool(): Pool {
    return this.pool;
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
