import { type DynamicModule, Module } from "@nestjs/common";
import { AppController } from "./app.controller.js";
import { StatusController } from "./status/status.controller.js";
import { ContractFixtureController } from "./testing/contract-fixture.controller.js";

export interface AppModuleOptions {
  /** Mounts test-only routes; createApp refuses this in production. */
  contractFixtures?: boolean;
}

@Module({})
export class AppModule {
  static register({ contractFixtures = false }: AppModuleOptions = {}): DynamicModule {
    return {
      module: AppModule,
      controllers: [
        AppController,
        StatusController,
        ...(contractFixtures ? [ContractFixtureController] : []),
      ],
    };
  }
}
