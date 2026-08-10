import { INestApplication, RequestMethod } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { setupTransactionContext } from "ape-nestjs-typeorm3-kit";
import { createConnection } from "net";
import * as request from "supertest";
import { AppModule } from "../src/app.module";
import { GLOBAL_PREFIX } from "../src/common/constants";

const requireE2e =
  process.env.CI === "true" || process.env.E2E_REQUIRE === "true";

function canConnect(host: string, port: number, timeoutMs = 1000): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ host, port });
    const done = (ok: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

/**
 * Smoke + partner auth e2e (needs Postgres + Redis).
 * Local without compose: skipped unless E2E_REQUIRE=true.
 * CI: always required (services in workflow).
 */
describe("Platform & Partner (e2e)", () => {
  let app: INestApplication | undefined;
  let bootError: unknown;

  beforeAll(async () => {
    const dbHost = process.env.DB_PRIMARY_HOST || "localhost";
    const dbPort = Number(process.env.DB_PRIMARY_PORT || 5432);
    const reachable = await canConnect(dbHost, dbPort);
    if (!reachable) {
      bootError = new Error(`Postgres not reachable at ${dbHost}:${dbPort}`);
      if (requireE2e) throw bootError;
      // eslint-disable-next-line no-console
      console.warn(
        "[e2e] AppModule boot skipped — start `yarn compose:up` or set E2E_REQUIRE=true",
      );
      return;
    }

    try {
      setupTransactionContext();
      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

      app = moduleFixture.createNestApplication();
      app.setGlobalPrefix(GLOBAL_PREFIX.API, {
        exclude: [
          { path: "health", method: RequestMethod.ALL },
          { path: "health/(.*)", method: RequestMethod.ALL },
          { path: "metrics", method: RequestMethod.ALL },
        ],
      });
      await app.init();
    } catch (error) {
      bootError = error;
      if (requireE2e) throw error;
      // eslint-disable-next-line no-console
      console.warn(
        "[e2e] AppModule boot skipped:",
        error instanceof Error ? error.message : error,
      );
    }
  }, 60_000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it("GET /health/live returns ok", async () => {
    if (!app) {
      expect(bootError).toBeDefined();
      return;
    }
    const res = await request(app.getHttpServer()).get("/health/live");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("GET /api/v1/inventory without API key is 401", async () => {
    if (!app) {
      expect(bootError).toBeDefined();
      return;
    }
    const res = await request(app.getHttpServer()).get("/api/v1/inventory");
    expect(res.status).toBe(401);
  });
});
