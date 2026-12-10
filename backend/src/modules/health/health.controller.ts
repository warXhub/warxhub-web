import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

interface HealthResponse {
  status: "ok";
  service: "warxhub-api";
}

@ApiTags("health")
@Controller("health")
export class HealthController {
  @Get()
  @ApiOperation({ summary: "Check API health" })
  health(): HealthResponse {
    return {
      status: "ok",
      service: "warxhub-api",
    };
  }
}
