import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { HttpStatus } from "@nestjs/common";
import { ApiException } from "~/@systems/exceptions";
import { NSIdempotency } from "~/common/enums";
import { IdempotencyKeyEntity, IdempotencyKeyRepo } from "~/domains/primary";

const TTL_MS = 7 * 24 * 60 * 60 * 1000;

function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const driverError = (error as { driverError?: { code?: string } }).driverError;
  if (driverError?.code === "23505") return true;
  return (error as { code?: string }).code === "23505";
}

export type IdempotencyClaimResult =
  | { action: "execute"; recordId: string }
  | {
      action: "replay";
      statusCode: number;
      body: Record<string, unknown> | null;
    }
  | { action: "conflict" };

@Injectable()
export class IdempotencyService {
  constructor(
    @InjectRepo(IdempotencyKeyRepo)
    private readonly repo: IdempotencyKeyRepo,
  ) {}

  async claim(params: {
    tenantId: string;
    idempotencyKey: string;
    method: string;
    path: string;
  }): Promise<IdempotencyClaimResult> {
    const existing = await this.repo.findOne({
      where: {
        tenantId: params.tenantId,
        idempotencyKey: params.idempotencyKey,
        requestMethod: params.method,
        requestPath: params.path,
      },
    });

    if (existing && existing.expiresAt.getTime() > Date.now()) {
      return this.resolveExisting(existing);
    }

    if (existing) {
      await this.repo.remove(existing);
    }

    const expiresAt = new Date(Date.now() + TTL_MS);
    try {
      const saved = await this.repo.save(
        this.repo.create({
          tenantId: params.tenantId,
          idempotencyKey: params.idempotencyKey,
          requestMethod: params.method,
          requestPath: params.path,
          status: NSIdempotency.EStatus.IN_PROGRESS,
          expiresAt,
        }),
      );
      return { action: "execute", recordId: saved.id! };
    } catch (error) {
      if (!isPgUniqueViolation(error)) throw error;
      const raced = await this.repo.findOne({
        where: {
          tenantId: params.tenantId,
          idempotencyKey: params.idempotencyKey,
          requestMethod: params.method,
          requestPath: params.path,
        },
      });
      if (!raced) {
        throw new ApiException(
          "Idempotency conflict — retry request",
          HttpStatus.CONFLICT,
        );
      }
      return this.resolveExisting(raced);
    }
  }

  async complete(
    recordId: string,
    responseStatus: number,
    responseBody: unknown,
  ): Promise<void> {
    const row = await this.repo.findOne({ where: { id: recordId } });
    if (!row) return;
    row.status = NSIdempotency.EStatus.COMPLETED;
    row.responseStatus = responseStatus;
    row.responseBody = this.serializeBody(responseBody);
    await this.repo.save(row);
  }

  async fail(recordId: string): Promise<void> {
    const row = await this.repo.findOne({ where: { id: recordId } });
    if (!row) return;
    row.status = NSIdempotency.EStatus.FAILED;
    await this.repo.save(row);
  }

  private resolveExisting(row: IdempotencyKeyEntity): IdempotencyClaimResult {
    if (row.status === NSIdempotency.EStatus.COMPLETED) {
      return {
        action: "replay",
        statusCode: row.responseStatus ?? HttpStatus.OK,
        body: row.responseBody ?? null,
      };
    }
    if (row.status === NSIdempotency.EStatus.IN_PROGRESS) {
      return { action: "conflict" };
    }
    return { action: "conflict" };
  }

  private serializeBody(body: unknown): Record<string, unknown> | null {
    if (body === undefined || body === null) return null;
    if (typeof body === "object") {
      try {
        return JSON.parse(JSON.stringify(body)) as Record<string, unknown>;
      } catch {
        return { value: String(body) };
      }
    }
    return { value: body };
  }
}
