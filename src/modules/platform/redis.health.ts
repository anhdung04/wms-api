import { Injectable } from "@nestjs/common";
import {
  HealthIndicator,
  HealthIndicatorResult,
  HealthCheckError,
} from "@nestjs/terminus";
import { RedisService } from "../@share/services/redis.service";
import { configEnv } from "~/@config/env";

@Injectable()
export class RedisHealthIndicator extends HealthIndicator {
  constructor(private readonly redisService: RedisService) {
    super();
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    const { REDIS_URL } = configEnv();

    // Redis optional: không cấu hình vẫn ready (memory fallback intentional)
    if (!REDIS_URL) {
      return this.getStatus(key, true, {
        mode: "memory-fallback",
        configured: false,
      });
    }

    const health = this.redisService.getHealth();
    const isHealthy = health.isRedisHealthy && health.hasRedisUrlConfigured;

    const result = this.getStatus(key, isHealthy, {
      mode: isHealthy ? "redis" : "unhealthy",
      configured: true,
      usingMemoryFallback: health.isUsingMemoryFallback,
    });

    if (!isHealthy) {
      throw new HealthCheckError("Redis check failed", result);
    }
    return result;
  }
}
