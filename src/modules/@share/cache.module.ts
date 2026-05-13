import { DynamicModule } from "@nestjs/common";
import { CacheModule } from "@nestjs/cache-manager";
import KeyvRedis from "@keyv/redis";
import Keyv from "keyv";
import { configEnv } from "../../@config/env";

export const SharedCacheModule: DynamicModule = CacheModule.registerAsync({
  isGlobal: true,
  useFactory: () => {
    const { REDIS_URL } = configEnv();
    if (REDIS_URL) {
      const redisStore = new Keyv({
        store: new KeyvRedis(REDIS_URL),
      });
      console.log("✅ Cache Store: Redis");
      console.log(`   Redis URL: ${REDIS_URL.replace(/:[^:@]+@/, ":****@")}`);
      return {
        store: redisStore as any,
      } as any;
    }
    console.log("⚠️  Cache Store: Memory (REDIS_URL not configured)");
    return {
      store: "memory",
    } as any;
  },
});
