import { Controller, Get, HttpStatus, Res } from "@nestjs/common";
import {
  ApiOkResponse,
  ApiProperty,
  ApiPropertyOptional,
  ApiServiceUnavailableResponse,
  ApiTags,
} from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import type { HealthCheckResult, ReadinessReport } from "@infiniprep/types";
import { HealthService } from "./health.service.js";

class LivenessResponse {
  @ApiProperty({ enum: ["ok"] })
  status!: "ok";
}

class HealthCheckResultDto implements HealthCheckResult {
  @ApiProperty({ enum: ["up", "down"] })
  status!: "up" | "down";

  @ApiProperty({ example: 3 })
  latencyMs!: number;

  @ApiPropertyOptional({ enum: ["timeout", "unreachable"] })
  reason?: "timeout" | "unreachable";
}

class HealthChecksDto {
  @ApiProperty({ type: HealthCheckResultDto })
  database!: HealthCheckResultDto;

  @ApiProperty({ type: HealthCheckResultDto })
  redis!: HealthCheckResultDto;
}

class ReadinessResponse implements ReadinessReport {
  @ApiProperty({ enum: ["ok", "unavailable"] })
  status!: "ok" | "unavailable";

  @ApiProperty({ type: HealthChecksDto })
  checks!: HealthChecksDto;
}

/**
 * Unversioned probes for load balancers and orchestrators. Exempt from rate
 * limits; successful probes are not logged.
 */
@ApiTags("health")
@SkipThrottle()
@Controller("health")
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** The process is running and serving HTTP. Never touches dependencies. */
  @Get("live")
  @ApiOkResponse({ type: LivenessResponse })
  live(): LivenessResponse {
    return { status: "ok" };
  }

  /** Every dependency answered within its timeout; route traffic here. */
  @Get("ready")
  @ApiOkResponse({ type: ReadinessResponse })
  @ApiServiceUnavailableResponse({ type: ReadinessResponse })
  async ready(
    @Res({ passthrough: true }) response: { status(code: number): unknown },
  ): Promise<ReadinessReport> {
    const report = await this.health.readiness();
    if (report.status !== "ok") response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return report;
  }
}
