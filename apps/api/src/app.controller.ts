import { Controller, Get } from "@nestjs/common";
import type { ServiceStatus } from "@infiniprep/types";

@Controller()
export class AppController {
  @Get()
  getRoot(): ServiceStatus {
    return { service: "infiniprep-api", status: "ok" };
  }
}
