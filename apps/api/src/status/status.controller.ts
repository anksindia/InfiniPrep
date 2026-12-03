import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiProperty, ApiTags } from "@nestjs/swagger";
import type { ServiceStatus } from "@infiniprep/types";

class ServiceStatusResponse implements ServiceStatus {
  @ApiProperty({ example: "infiniprep-api" })
  service!: string;

  @ApiProperty({ enum: ["ok"] })
  status!: "ok";
}

@ApiTags("status")
@Controller({ path: "status", version: "1" })
export class StatusController {
  @Get()
  @ApiOkResponse({
    type: ServiceStatusResponse,
    description: "The API process is serving requests.",
  })
  getStatus(): ServiceStatus {
    return { service: "infiniprep-api", status: "ok" };
  }
}
