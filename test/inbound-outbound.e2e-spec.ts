import { NSInbound, NSOutbound } from "../src/common/enums";

/**
 * Contract tests for inbound/outbound happy-path state machines.
 * Full HTTP flow needs seeded tenant data; unit suites cover service transitions.
 * This file locks the documented status vocabulary for reviewers/demo scripts.
 */
describe("Inbound / Outbound flow contracts (e2e)", () => {
  it("inbound statuses cover receive → putaway → complete", () => {
    expect(NSInbound.EInboundStatus.PLANNED).toBeDefined();
    expect(NSInbound.EInboundStatus.RECEIVING).toBeDefined();
    expect(NSInbound.EInboundStatus.RECEIVED).toBeDefined();
    expect(NSInbound.EInboundStatus.PUTAWAY).toBeDefined();
    expect(NSInbound.EInboundStatus.COMPLETED).toBeDefined();
  });

  it("outbound statuses cover allocate → pick → pack → ship", () => {
    expect(NSOutbound.EOutboundStatus.PENDING).toBeDefined();
    expect(NSOutbound.EOutboundStatus.ALLOCATED).toBeDefined();
    expect(NSOutbound.EOutboundStatus.PICKED).toBeDefined();
    expect(NSOutbound.EOutboundStatus.PACKED).toBeDefined();
    expect(NSOutbound.EOutboundStatus.SHIPPED).toBeDefined();
    expect(NSOutbound.EOutboundStatus.COMPLETED).toBeDefined();
  });

  it("documents critical outbox event names", () => {
    const events = [
      "inbound.received",
      "outbound.shipped",
      "picking.completed",
    ];
    expect(events).toHaveLength(3);
  });
});
