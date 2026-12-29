import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  initialOrder,
  locked,
  makeInvoice,
  offersFor,
  stageCount,
  stages,
  type CompanyKey,
  type OrderState,
  type Phase,
  type Priority,
  type Filter,
} from "./model";
import { ORDER } from "./data";
interface Store {
  company: CompanyKey;
  orders: Record<CompanyKey, OrderState>;
  running: boolean;
  switchCompany: (key: CompanyKey) => void;
  setStage: (phase: Phase) => void;
  setRunning: (running: boolean) => void;
  tick: () => void;
  restart: () => void;
  choose: (id: number, key: string) => void;
  setPriority: (priority: Priority) => void;
  setFilter: (filter: Filter) => void;
  expand: (id: number) => void;
  approve: () => void;
  pay: () => void;
  cancel: () => void;
}
export const useOrderStore = create<Store>()(
  persist(
    (set, get) => {
      const update = (fn: (order: OrderState) => OrderState) =>
        set((s) => ({
          orders: { ...s.orders, [s.company]: fn(s.orders[s.company]) },
        }));
      const transition = (phase: Phase) =>
        update((o) => {
          const next = {
            ...o,
            phase,
            count: stageCount(phase),
            filter: "all" as Filter,
            expanded: null,
            cancelledFrom: null,
            invoice: null,
          };
          return {
            ...next,
            invoice: ["approved", "paid", "completed"].includes(phase)
              ? (o.invoice ?? makeInvoice(next, get().company))
              : null,
          };
        });
      return {
        company: "primary",
        orders: {
          primary: initialOrder(
            typeof location !== "undefined" && location.hash === "#order/853933"
              ? "partial"
              : "empty",
          ),
          secondary: initialOrder(),
        },
        running:
          typeof location !== "undefined" &&
          location.hash !== "#order/853933" &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches,
        switchCompany: (company) => set({ company, running: false }),
        setRunning: (running) => set({ running }),
        setStage: (phase) => {
          set({ running: false });
          if (phase === "cancelled") {
            get().cancel();
            return;
          }
          transition(phase);
        },
        tick: () => {
          const o = get().orders[get().company];
          if (o.phase === "cancelled" || o.phase === "completed") {
            set({ running: false });
            return;
          }
          if (o.phase === "search" && o.count < 8) {
            update((s) => ({ ...s, count: s.count + 1 }));
            return;
          }
          const next = stages[stages.indexOf(o.phase) + 1];
          transition(next);
        },
        restart: () => {
          update(() => initialOrder());
          set({ running: true });
        },
        choose: (id, key) =>
          update((o) => {
            const item = ORDER.items.find((i) => i.id === id);
            if (
              locked(o) ||
              !item ||
              id > o.count ||
              !offersFor(item).some(
                (v) => v.key === key && v.stock >= item.quantity,
              )
            )
              return o;
            return { ...o, choices: { ...o.choices, [id]: key } };
          }),
        setPriority: (priority) =>
          update((o) => (locked(o) ? o : { ...o, priority, choices: {} })),
        setFilter: (filter) => update((o) => ({ ...o, filter })),
        expand: (id) =>
          update((o) => ({ ...o, expanded: o.expanded === id ? null : id })),
        approve: () => {
          const o = get().orders[get().company];
          if (o.phase !== "review" || o.count !== 10) return;
          set({ running: false });
          transition("approved");
        },
        pay: () => {
          const o = get().orders[get().company];
          if (o.phase !== "approved") return;
          update((o) => ({ ...o, phase: "paid" }));
          set({ running: false });
        },
        cancel: () => {
          update((o) =>
            ["empty", "completed", "cancelled"].includes(o.phase)
              ? o
              : { ...o, phase: "cancelled", cancelledFrom: o.phase },
          );
          set({ running: false });
        },
      };
    },
    {
      name: "snabro-orders-v1",
      partialize: (s) => ({
        company: s.company,
        orders: s.orders,
        running: false,
      }),
    },
  ),
);
export const useCurrentOrder = () => useOrderStore((s) => s.orders[s.company]);
