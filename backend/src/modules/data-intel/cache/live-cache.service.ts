import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";

interface LiveCacheEntry {
  value: unknown;
  cachedAtMs: number;
  expiresAtMs: number;
  ttlSeconds: number;
}

export interface LiveCacheResult<T> {
  value: T;
  cachedAt: string;
  expiresAt: string;
  ttlSeconds: number;
}

export interface LiveCacheStats {
  activeEntries: number;
  keys: Array<{ key: string; expiresAt: string }>;
}

const PURGE_INTERVAL_MS = 60_000;

@Injectable()
export class LiveCacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LiveCacheService.name);
  private readonly entries = new Map<string, LiveCacheEntry>();
  private purgeInterval: NodeJS.Timeout | null = null;

  onModuleInit(): void {
    this.purgeInterval = setInterval(() => {
      this.purgeExpired();
    }, PURGE_INTERVAL_MS);
    this.purgeInterval.unref();
  }

  onModuleDestroy(): void {
    if (this.purgeInterval !== null) {
      clearInterval(this.purgeInterval);
      this.purgeInterval = null;
    }
    this.entries.clear();
  }

  get<T>(
    key: string,
  ): {
    value: T;
    cachedAt: string;
    expiresAt: string;
    ttlSeconds: number;
  } | null {
    const entry = this.entries.get(key);
    if (!entry) {
      return null;
    }
    if (entry.expiresAtMs <= Date.now()) {
      this.entries.delete(key);
      return null;
    }

    return {
      value: entry.value as T,
      cachedAt: new Date(entry.cachedAtMs).toISOString(),
      expiresAt: new Date(entry.expiresAtMs).toISOString(),
      ttlSeconds: entry.ttlSeconds,
    };
  }

  set<T>(key: string, value: T, ttlSeconds: number): void {
    if (key.trim().length === 0) {
      throw new Error("Live cache key must not be empty.");
    }
    if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1) {
      throw new Error("Live cache TTL must be a positive integer in seconds.");
    }

    const cachedAtMs = Date.now();
    this.entries.set(key, {
      value,
      cachedAtMs,
      expiresAtMs: cachedAtMs + ttlSeconds * 1_000,
      ttlSeconds,
    });
  }

  delete(key: string): void {
    this.entries.delete(key);
  }

  purgeExpired(): number {
    const now = Date.now();
    let removed = 0;
    for (const [key, entry] of this.entries) {
      if (entry.expiresAtMs <= now) {
        this.entries.delete(key);
        removed += 1;
      }
    }
    if (removed > 0) {
      this.logger.debug(`Purged ${removed} expired live-cache entries.`);
    }
    return removed;
  }

  getStats(): LiveCacheStats {
    this.purgeExpired();
    const keys = [...this.entries.entries()]
      .map(([key, entry]) => ({
        key,
        expiresAt: new Date(entry.expiresAtMs).toISOString(),
      }))
      .sort((left, right) => left.key.localeCompare(right.key));
    return { activeEntries: keys.length, keys };
  }
}
