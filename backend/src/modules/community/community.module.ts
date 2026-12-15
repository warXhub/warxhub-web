import { Module } from "@nestjs/common";
import {
  CommunityController,
  CommunityMutationsController,
} from "./community.controller";
import { CommunityRepository } from "./community.repository";
import { CommunityService } from "./community.service";
import { CommunitySessionGuard } from "./community-session.guard";

@Module({
  controllers: [CommunityController, CommunityMutationsController],
  providers: [CommunityRepository, CommunityService, CommunitySessionGuard],
  exports: [CommunityService],
})
export class CommunityModule {}

