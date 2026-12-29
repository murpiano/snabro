import { beforeEach, describe, expect, it, vi } from "vitest";
import { ORDER } from "./data";
import {
  bestOffer,
  currentInvoice,
  initialOrder,
  locked,
  makeInvoice,
  offersFor,
  shippingLabel,
} from "./model";
// Storage is a browser boundary; business rules remain testable without a DOM.
const storage = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => storage.delete(key),
});
vi.stubGlobal("window", { localStorage });
const { useOrderStore } = await import("./store");
beforeEach(() => {
  useOrderStore.setState({
    company: "primary",
    orders: { primary: initialOrder("partial"), secondary: initialOrder() },
    running: false,
  });
});
describe("proposal calculations", () => {
  it("totals the nine supplied positions without treating the pending item as free", () => {
    const invoice = makeInvoice(initialOrder("partial"), "primary");
    expect(invoice.totalKopecks).toBe(13178600);
    expect(invoice.items).toHaveLength(9);
    expect(invoice.pendingCount).toBe(1);
    expect(shippingLabel(invoice.items)).toBe("5–7 раб. дней");
  });
  it("adds the tenth demonstration position at its actual quantity", () => {
    const invoice = makeInvoice(initialOrder("matched"), "primary");
    expect(invoice.totalKopecks).toBe(13892600);
    expect(invoice.items[9].lineTotalKopecks).toBe(714000);
  });
  it("excludes the cheaper supplier with insufficient stock from both priorities", () => {
    for (const item of ORDER.items) {
      expect(bestOffer(item, "price").key).toBe("base");
      expect(bestOffer(item, "time").key).toBe("fast");
      expect(
        offersFor(item).find((o) => o.key === "short")?.stock,
      ).toBeLessThan(item.quantity);
    }
  });
  it("recalculates the total and latest dispatch when the priority changes", () => {
    const s = useOrderStore.getState();
    s.setPriority("time");
    const o = useOrderStore.getState().orders.primary,
      invoice = makeInvoice(o, "primary");
    expect(invoice.totalKopecks).toBe(15553400);
    expect(shippingLabel(invoice.items)).toBe("1 раб. день");
    s.choose(8, "base");
    expect(
      shippingLabel(
        makeInvoice(useOrderStore.getState().orders.primary, "primary").items,
      ),
    ).toBe("5–7 раб. дней");
  });
  it("ignores unavailable and unprocessed supplier selections", () => {
    const s = useOrderStore.getState();
    s.choose(1, "short");
    s.choose(10, "fast");
    expect(useOrderStore.getState().orders.primary.choices).toEqual({});
  });
});
describe("order lifecycle", () => {
  it("requires confirmed prices before approval and approval before payment", () => {
    const s = useOrderStore.getState();
    s.approve();
    s.pay();
    expect(useOrderStore.getState().orders.primary.phase).toBe("partial");
    s.setStage("review");
    s.approve();
    expect(useOrderStore.getState().orders.primary.phase).toBe("approved");
    s.pay();
    expect(useOrderStore.getState().orders.primary.phase).toBe("paid");
  });
  it("freezes the selected invoice through payment and cancellation", () => {
    const s = useOrderStore.getState();
    s.setStage("review");
    s.choose(1, "fast");
    s.approve();
    const snapshot = useOrderStore.getState().orders.primary.invoice;
    s.choose(1, "base");
    s.setPriority("time");
    s.pay();
    s.cancel();
    const o = useOrderStore.getState().orders.primary;
    expect(o.invoice).toBe(snapshot);
    expect(currentInvoice(o, "primary")).toBe(snapshot);
    expect(o.cancelledFrom).toBe("paid");
    expect(locked(o)).toBe(true);
  });
  it("isolates company states, invoices and resets", () => {
    const s = useOrderStore.getState();
    s.setStage("review");
    s.approve();
    const first = useOrderStore.getState().orders.primary;
    s.switchCompany("secondary");
    expect(useOrderStore.getState().orders.secondary.phase).toBe("empty");
    s.setStage("review");
    s.setPriority("time");
    s.approve();
    expect(useOrderStore.getState().orders.secondary.invoice?.payer.name).toBe(
      "ООО «Север Проект»",
    );
    s.restart();
    expect(useOrderStore.getState().orders.primary).toBe(first);
    s.switchCompany("primary");
    expect(useOrderStore.getState().running).toBe(false);
  });
  it("invalidates an issued invoice when the demo rewinds to editable stages", () => {
    const s = useOrderStore.getState();
    s.setStage("approved");
    expect(useOrderStore.getState().orders.primary.invoice).not.toBeNull();
    s.setStage("review");
    expect(useOrderStore.getState().orders.primary.invoice).toBeNull();
    s.choose(1, "fast");
    expect(
      makeInvoice(useOrderStore.getState().orders.primary, "primary")
        .totalKopecks,
    ).toBeGreaterThan(13892600);
  });
  it("stops automatic processing after cancellation and completion", () => {
    const s = useOrderStore.getState();
    s.cancel();
    s.tick();
    expect(useOrderStore.getState().orders.primary.phase).toBe("cancelled");
    expect(useOrderStore.getState().running).toBe(false);
    s.setStage("completed");
    s.tick();
    expect(useOrderStore.getState().orders.primary.phase).toBe("completed");
  });
});
