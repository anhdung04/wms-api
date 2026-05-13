import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from "@nestjs/common";
import Keyv from "keyv";
import KeyvRedis from "@keyv/redis";
import { configEnv } from "~/@config/env";

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private keyv: Keyv | null = null;
  private readonly memoryKeyv: Keyv = new Keyv();
  private isRedisHealthy = false;

  onModuleInit() {
    const { REDIS_URL } = configEnv();
    if (REDIS_URL) {
      try {
        const store: any = new KeyvRedis(REDIS_URL);
        this.keyv = new Keyv({ store });
        this.isRedisHealthy = true;

        this.keyv.on("error", (err) => {
          if (this.isRedisHealthy) {
            this.logger.error(
              `Keyv Redis văng lỗi: ${err.message}. ⚠️ KÍCH HOẠT FALLBACK: Lùi về dùng Memory Cache!`,
            );
            this.isRedisHealthy = false;
          }
        });

        const redisDb = (store as any).client || (store as any).redis;
        if (redisDb && typeof redisDb.on === "function") {
          redisDb.on("connect", () => {
            if (!this.isRedisHealthy) {
              this.logger.log(
                `✅ Redis đã kết nối lại thành công! Phục hồi Redis Caching.`,
              );
              this.isRedisHealthy = true;
            }
          });
        }

        this.logger.log(
          "RedisService initialized. Đã bật tính năng Fallback Memory!",
        );
      } catch (err) {
        this.logger.error("Lỗi khởi tạo Redis, lùi về Memory.", err);
      }
    } else {
      this.logger.warn(
        "REDIS_URL trống. RedisService sẽ chỉ dùng Memory Cache (RAM).",
      );
    }
  }

  onModuleDestroy() {
    if (this.keyv && typeof this.keyv.disconnect === "function") {
      this.keyv.disconnect();
      this.logger.log("RedisService disconnected");
    }
  }

  /**
   * 💡 HƯỚNG DẪN DÀNH CHO DEVS:
   *
   * Truy cập trực tiếp vào instance Keyv để sử dụng các hàm tùy biến (nếu cần).
   * Lưu ý: Luôn check `null` trước khi xài phòng trường hợp server chạy không bật Redis.
   */
  getKeyvClient(): Keyv | null {
    return this.keyv;
  }

  /**
   * Truy xuất trạng thái kết nối hiện tại của hệ thống Redis Cache
   */
  getHealth() {
    return {
      isRedisHealthy: this.isRedisHealthy,
      hasRedisUrlConfigured: !!this.keyv,
      isUsingMemoryFallback: !this.isRedisHealthy || !this.keyv,
    };
  }

  /**
   * 📌 Lấy giá trị từ Redis thông qua key
   *
   * @param key String key cần lấy
   * @returns Trả về nội dung (nếu tồn tại) hoặc null
   *
   * @example
   * const val = await this.redisService.get('user_session_123');
   */

  async get(key: string): Promise<any | null> {
    if (this.keyv && this.isRedisHealthy) {
      try {
        // Giới hạn thời gian chờ Redis 1.5 giây để chống treo (khi Redis cache command vô offline queue)
        const val = await Promise.race([
          this.keyv.get(key),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Timeout quá 1500ms")), 1500),
          ),
        ]);
        if (val !== undefined && val !== null) return val;
      } catch (_e) {
        // Ignored, fallback to memory
      }
    }
    // Fallback lôi từ bộ nhớ RAM ra
    return this.memoryKeyv.get(key);
  }

  /**
   * 📌 Lưu trữ dữ liệu vào Redis
   *
   * @param key Tên key
   * @param value Giá trị cần lưu (hỗ trợ object, string, arrays...)
   * @param ttlSeconds Thời gian sống của cache (tính bằng GIÂY). Truyền null/undefined nếu muốn sống vĩnh viễn.
   *
   * @example
   * await this.redisService.set('user_session_123', { name: "Ape" }, 300); // Lưu 5 phút
   */

  async set(key: string, value: any, ttlSeconds?: number): Promise<boolean> {
    const ttlMs =
      ttlSeconds !== undefined && ttlSeconds !== null
        ? ttlSeconds * 1000
        : undefined;

    // Luôn luôn backup vào memory
    await this.memoryKeyv.set(key, value, ttlMs);

    if (this.keyv && this.isRedisHealthy) {
      try {
        await Promise.race([
          this.keyv.set(key, value, ttlMs),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Timeout quá 1500ms")), 1500),
          ),
        ]);
        return true;
      } catch (_e) {
        this.logger.warn(`Lỗi lưu Redis key ${key}, đã lưu sang Memory`);
        return false;
      }
    }

    return true; // Set trên memory mặc định thành công lập tức
  }

  /**
   * 📌 Xóa một key khỏi Redis
   *
   * @param key Tên key cần xóa
   * @returns true nếu xóa thành công, false nếu lỗi (hoặc không tồn tại)
   *
   * @example
   * await this.redisService.del('user_session_123');
   */
  async del(key: string): Promise<boolean> {
    await this.memoryKeyv.delete(key);

    if (this.keyv && this.isRedisHealthy) {
      try {
        await Promise.race([
          this.keyv.delete(key),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Timeout quá 1500ms")), 1500),
          ),
        ]);
        return true;
      } catch (_e) {
        return false;
      }
    }
    return true;
  }

  /**
   * 📌 Lấy dữ liệu từ cache, nếu không có thì gọi hàm lấy dữ liệu mới và tự động lưu lại
   *
   * @param key Tên key
   * @param fetcher Hàm async trả về dữ liệu nếu bị miss cache
   * @param ttlSeconds Thời gian sống của cache mới khi miss (GIÂY)
   */
  async wrap<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlSeconds?: number,
  ): Promise<T> {
    const cached = await this.get(key);
    if (cached !== null && cached !== undefined) {
      return cached;
    }
    const freshData = await fetcher();
    if (freshData !== null && freshData !== undefined) {
      await this.set(key, freshData, ttlSeconds);
    }
    return freshData;
  }
}
