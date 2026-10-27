import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { In } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSLocation, NSOutbound } from "~/common/enums";
import {
  InventoryAllocationRepo,
  LocationRepo,
  MemberRepo,
  OutboundRepo,
  PickTaskRepo,
  WarehouseRepo,
  WaveRepo,
} from "~/domains/primary";
import { OutboxService } from "~/modules/outbox/outbox.service";
import { clientSessionContext } from "../client-session.context";
import { assertWarehouseAccess } from "../@utils/warehouse-scope.util";
import { AssignWaveTasksDto, CreateWaveDto, ListWaveDto } from "./dto";

@Injectable()
export class WaveService {
  constructor(
    @InjectRepo(WaveRepo) private readonly waveRepo: WaveRepo,
    @InjectRepo(OutboundRepo) private readonly outboundRepo: OutboundRepo,
    @InjectRepo(InventoryAllocationRepo)
    private readonly allocationRepo: InventoryAllocationRepo,
    @InjectRepo(PickTaskRepo) private readonly pickTaskRepo: PickTaskRepo,
    @InjectRepo(LocationRepo) private readonly locationRepo: LocationRepo,
    @InjectRepo(WarehouseRepo) private readonly warehouseRepo: WarehouseRepo,
    @InjectRepo(MemberRepo) private readonly memberRepo: MemberRepo,
    private readonly outboxService: OutboxService,
  ) {}

  async list(params: ListWaveDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) {
      assertWarehouseAccess(params.warehouseId);
      where.warehouseId = params.warehouseId;
    }
    if (params.status) where.status = params.status;

    const result = await this.waveRepo.findPagination(
      {
        where,
        relations: { warehouse: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );

    const waveIds = (result.data || []).map((w) => w.id).filter(Boolean);
    if (waveIds.length === 0) return result;

    const outbounds = await this.outboundRepo.find({
      where: { tenantId, waveId: In(waveIds) },
      select: ["id", "waveId"],
    });

    const tasks = await this.pickTaskRepo.find({
      where: { tenantId, waveId: In(waveIds) },
      select: ["id", "waveId", "quantity", "status"],
    });

    const dataWithMetrics = result.data.map((wave) => {
      const waveOutbounds = outbounds.filter((o) => o.waveId === wave.id);
      const waveTasks = tasks.filter((t) => t.waveId === wave.id);
      const totalQuantity = waveTasks.reduce((sum, t) => sum + (t.quantity || 0), 0);
      const completedTasks = waveTasks.filter(
        (t) =>
          t.status === NSOutbound.EPickTaskStatus.COMPLETED ||
          t.status === NSOutbound.EPickTaskStatus.SHORT_PICKED,
      );
      const completedQuantity = completedTasks.reduce((sum, t) => sum + (t.quantity || 0), 0);
      const progressPercent =
        waveTasks.length > 0
          ? Math.round((completedTasks.length / waveTasks.length) * 100)
          : 0;

      return {
        ...wave,
        outboundCount: waveOutbounds.length,
        taskCount: waveTasks.length,
        totalQuantity,
        completedQuantity,
        progressPercent,
      };
    });

    return { ...result, data: dataWithMetrics };
  }

  async detail(id: string) {
    const wave = await this.findWaveOrFail(id);
    const outbounds = await this.outboundRepo.find({
      where: {
        tenantId: clientSessionContext.tenantId,
        waveId: wave.id,
      },
      relations: {
        customer: true,
      },
      order: { createdDate: "ASC" },
    });
    const tasks = await this.pickTaskRepo.find({
      where: {
        tenantId: clientSessionContext.tenantId,
        waveId: wave.id,
      },
      relations: {
        fromLocation: true,
        toLocation: true,
        outbound: true,
        allocation: {
          inventory: { product: true },
        },
        assignee: true,
      },
      order: { createdDate: "ASC" },
    });
    return { ...wave, outbounds, tasks };
  }

  @Transactional()
  async create(dto: CreateWaveDto) {
    const tenantId = clientSessionContext.tenantId;
    assertWarehouseAccess(dto.warehouseId);

    const warehouse = await this.warehouseRepo.findOne({
      where: { id: dto.warehouseId, tenantId },
    });
    if (!warehouse) throw new BusinessException("Warehouse not found");

    const outbounds = await this.outboundRepo.find({
      where: { tenantId, id: In(dto.outboundIds) },
    });
    if (outbounds.length !== dto.outboundIds.length) {
      throw new BusinessException("One or more outbounds not found");
    }

    const eligible = [
      NSOutbound.EOutboundStatus.ALLOCATED,
      NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED,
    ];
    for (const outbound of outbounds) {
      assertWarehouseAccess(outbound.warehouseId);
      if (outbound.warehouseId !== dto.warehouseId) {
        throw new BusinessException(
          `Outbound ${outbound.referenceNumber} warehouse mismatch`,
        );
      }
      if (!eligible.includes(outbound.status)) {
        throw new BusinessException(
          `Outbound ${outbound.referenceNumber} must be ALLOCATED or PARTIALLY_ALLOCATED`,
        );
      }
      if (outbound.waveId) {
        throw new BusinessException(
          `Outbound ${outbound.referenceNumber} already on a wave`,
        );
      }
    }

    const wave = await this.waveRepo.save(
      this.waveRepo.create({
        tenantId,
        warehouseId: dto.warehouseId,
        code: `WV-${Date.now().toString(36).toUpperCase()}`,
        status: NSOutbound.EWaveStatus.CREATED,
        note: dto.note ?? null,
      }),
    );

    for (const outbound of outbounds) {
      outbound.waveId = wave.id;
      await this.outboundRepo.save(outbound);
    }

    return this.detail(wave.id!);
  }

  /** Create PENDING pick tasks from ALLOCATED lines; stage target = first STAGING. */
  @Transactional()
  async release(id: string) {
    const wave = await this.findWaveOrFail(id);
    if (wave.status !== NSOutbound.EWaveStatus.CREATED) {
      throw new BusinessException(
        `Cannot release wave in status ${wave.status}`,
      );
    }

    const tenantId = clientSessionContext.tenantId;
    const staging = await this.locationRepo.findOne({
      where: {
        tenantId,
        warehouseId: wave.warehouseId,
        locationType: NSLocation.ELocationType.STAGING,
        status: NSLocation.EStatus.ACTIVE,
      },
      order: { createdDate: "ASC" },
    });
    if (!staging) {
      throw new BusinessException("No ACTIVE STAGING location in warehouse");
    }

    const outbounds = await this.outboundRepo.find({
      where: { tenantId, waveId: wave.id },
    });
    if (outbounds.length === 0) {
      throw new BusinessException("Wave has no outbounds");
    }

    let created = 0;
    for (const outbound of outbounds) {
      const allocations = await this.allocationRepo.find({
        where: {
          tenantId,
          outboundId: outbound.id,
          status: NSOutbound.EAllocationStatus.ALLOCATED,
        },
      });
      for (const allocation of allocations) {
        const existing = await this.pickTaskRepo.findOne({
          where: {
            tenantId,
            allocationId: allocation.id,
            status: NSOutbound.EPickTaskStatus.PENDING,
          },
        });
        if (existing) continue;

        await this.pickTaskRepo.save(
          this.pickTaskRepo.create({
            tenantId,
            outboundId: outbound.id,
            allocationId: allocation.id,
            waveId: wave.id,
            fromLocationId: allocation.locationId,
            toLocationId: staging.id,
            quantity: allocation.quantity,
            status: NSOutbound.EPickTaskStatus.PENDING,
          }),
        );
        created += 1;
      }
    }

    if (created === 0) {
      throw new BusinessException("No ALLOCATED lines to release as pick tasks");
    }

    wave.status = NSOutbound.EWaveStatus.RELEASED;
    wave.releasedAt = new Date();
    await this.waveRepo.save(wave);

    await this.outboxService.enqueue({
      eventName: "wave.released",
      idempotencyKey: `wave.released:${wave.id}`,
      tenantId,
      payload: {
        waveId: wave.id,
        warehouseId: wave.warehouseId,
        tenantId,
        taskCount: created,
        outboundIds: outbounds.map((row) => row.id),
      },
    });

    return this.detail(id);
  }

  @Transactional()
  async assign(id: string, dto: AssignWaveTasksDto) {
    const wave = await this.findWaveOrFail(id);
    if (wave.status !== NSOutbound.EWaveStatus.RELEASED) {
      throw new BusinessException(
        `Cannot assign tasks in wave status ${wave.status}`,
      );
    }

    const tenantId = clientSessionContext.tenantId;
    const member = await this.memberRepo.findOne({
      where: { id: dto.memberId, tenantId },
    });
    if (!member) throw new BusinessException("Member not found");

    const where: Record<string, unknown> = {
      tenantId,
      waveId: wave.id,
      status: NSOutbound.EPickTaskStatus.PENDING,
    };
    if (dto.pickTaskIds?.length) {
      where.id = In(dto.pickTaskIds);
    }

    const tasks = await this.pickTaskRepo.find({ where });
    if (tasks.length === 0) {
      throw new BusinessException("No PENDING pick tasks to assign");
    }
    if (dto.pickTaskIds?.length && tasks.length !== dto.pickTaskIds.length) {
      throw new BusinessException(
        "One or more pick tasks not found or not PENDING in this wave",
      );
    }

    for (const task of tasks) {
      task.assigneeMemberId = member.id;
      await this.pickTaskRepo.save(task);
    }

    return this.detail(id);
  }

  @Transactional()
  async complete(id: string) {
    const wave = await this.findWaveOrFail(id);
    if (wave.status !== NSOutbound.EWaveStatus.RELEASED) {
      throw new BusinessException(
        `Cannot complete wave in status ${wave.status}`,
      );
    }

    const pending = await this.pickTaskRepo.count({
      where: {
        tenantId: clientSessionContext.tenantId,
        waveId: wave.id,
        status: NSOutbound.EPickTaskStatus.PENDING,
      },
    });
    if (pending > 0) {
      throw new BusinessException(
        `Wave still has ${pending} PENDING pick task(s)`,
      );
    }

    wave.status = NSOutbound.EWaveStatus.COMPLETED;
    wave.completedAt = new Date();
    await this.waveRepo.save(wave);
    return this.detail(id);
  }

  @Transactional()
  async cancel(id: string) {
    const wave = await this.findWaveOrFail(id);
    if (wave.status !== NSOutbound.EWaveStatus.CREATED) {
      throw new BusinessException(
        `Cannot cancel wave in status ${wave.status}`,
      );
    }

    const tenantId = clientSessionContext.tenantId;
    const outbounds = await this.outboundRepo.find({
      where: { tenantId, waveId: wave.id },
    });
    for (const outbound of outbounds) {
      outbound.waveId = null;
      await this.outboundRepo.save(outbound);
    }

    wave.status = NSOutbound.EWaveStatus.CANCELLED;
    await this.waveRepo.save(wave);
    return this.detail(id);
  }

  private async findWaveOrFail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const wave = await this.waveRepo.findOne({
      where: { id, tenantId },
      relations: { warehouse: true },
    });
    if (!wave) throw new BusinessException("Wave not found");
    assertWarehouseAccess(wave.warehouseId);
    return wave;
  }
}
