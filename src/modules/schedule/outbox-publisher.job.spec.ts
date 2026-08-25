import { EventEmitter2 } from "@nestjs/event-emitter";
import { Test, TestingModule } from "@nestjs/testing";
import { NSOutbox } from "~/common/enums";
import { OutboxMessageRepo } from "~/domains/primary";
import { OutboxPublisherJob } from "./outbox-publisher.job";

jest.mock("typeorm-transactional", () => ({
  Transactional: () => () => undefined,
}));

describe("OutboxPublisherJob", () => {
  let job: OutboxPublisherJob;
  let outboxRepo: Record<string, jest.Mock>;
  let eventEmitter: { emitAsync: jest.Mock };
  let qb: {
    where: jest.Mock;
    orderBy: jest.Mock;
    setLock: jest.Mock;
    getOne: jest.Mock;
  };

  beforeEach(async () => {
    qb = {
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
    };
    outboxRepo = {
      createQueryBuilder: jest.fn(() => qb),
      save: jest.fn(async (row) => row),
    };
    eventEmitter = { emitAsync: jest.fn().mockResolvedValue([]) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OutboxPublisherJob,
        { provide: OutboxMessageRepo, useValue: outboxRepo },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    job = module.get(OutboxPublisherJob);
  });

  it("emits async then marks PUBLISHED", async () => {
    const message = {
      id: "obx-1",
      eventName: "outbound.shipped",
      payload: { outboundId: "out-1" },
      status: NSOutbox.EStatus.PENDING,
      attempts: 0,
    };
    qb.getOne.mockResolvedValueOnce(message).mockResolvedValueOnce(null);

    const published = await job.publishPending();

    expect(qb.setLock).toHaveBeenCalledWith("pessimistic_partial_write");
    expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
      "outbound.shipped",
      message.payload,
    );
    expect(outboxRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: NSOutbox.EStatus.PUBLISHED,
        attempts: 1,
      }),
    );
    expect(published).toBe(1);
  });

  it("does not mark PUBLISHED when emitAsync fails", async () => {
    const message = {
      id: "obx-1",
      eventName: "outbound.shipped",
      payload: {},
      status: NSOutbox.EStatus.PENDING,
      attempts: 0,
    };
    qb.getOne.mockResolvedValueOnce(message).mockResolvedValueOnce(null);
    eventEmitter.emitAsync.mockRejectedValueOnce(new Error("listener down"));

    const published = await job.publishPending();

    expect(published).toBe(0);
    expect(outboxRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: NSOutbox.EStatus.PENDING,
        attempts: 1,
        lastError: "listener down",
      }),
    );
  });
});
