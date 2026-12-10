import { Module } from "@nestjs/common";
import { LiveCacheService } from "./live-cache.service";

@Module({
  providers: [LiveCacheService],
  exports: [LiveCacheService],
})
export class LiveCacheModule {}
