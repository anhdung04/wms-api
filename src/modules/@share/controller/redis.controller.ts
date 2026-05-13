import { Query } from "@nestjs/common";
import { RedisService } from "../services/redis.service";
import { DefController, DefGet } from "ape-nestjs-typeorm3-kit";

@DefController("redis")
export class RedisController {
  constructor(private readonly redisService: RedisService) {}

  /**
   * Endpoint để check trạng thái hoạt động của Redis / Memory Cache
   */
  @DefGet("health")
  getHealth() {
    return this.redisService.getHealth();
  }

  /**
   * Lấy giá trị của một key
   * Cách gọi: GET /api/publics/dev-redis/key?k=tên_key_của_bạn
   */
  @DefGet("key")
  async getKey(@Query("k") key: string) {
    if (!key)
      return { success: false, message: "Vui lòng truyền param ?k=..." };
    const value = await this.redisService.get(key);
    return {
      success: true,
      key,
      value,
      source: this.redisService.getHealth().isUsingMemoryFallback
        ? "MEMORY_CACHE(Fallback)"
        : "REDIS_SERVER",
    };
  }
  /**
   * Xóa một key
   * Cách gọi: DELETE /api/publics/dev-redis/key?k=tên_key_của_bạn
   */
  // @Delete('key')
  // async delKey(@Query('k') key: string) {
  //   if (!key) return { success: false, message: 'Vui lòng truyền param ?k=...' };
  //   const success = await this.redisService.del(key);
  //   return {
  //     success,
  //     key,
  //     message: success ? 'Xóa thành công' : 'Không tồn tại key để xóa (hoặc lỗi xoá)',
  //   };
  // }
}
