import { Module } from "@nestjs/common";
import { AppController } from "./app.controller.js";
import { StatusController } from "./status/status.controller.js";

@Module({
  controllers: [AppController, StatusController],
})
export class AppModule {}
