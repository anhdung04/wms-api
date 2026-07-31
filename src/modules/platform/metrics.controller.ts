import { Controller, Get, Header, Res } from "@nestjs/common";
import { Response } from "express";
import { MetricsService } from "./metrics.service";

@Controller()
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Get("metrics")
  @Header("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
  async metrics(@Res() res: Response): Promise<void> {
    const body = await this.metricsService.getMetrics();
    res.send(body);
  }
}
