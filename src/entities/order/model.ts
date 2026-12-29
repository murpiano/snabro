import { ORDER } from "./data";
export type Item = (typeof ORDER.items)[number];
export const stages = [
  "empty",
  "received",
  "search",
  "partial",
  "matched",
  "review",
  "approved",
  "paid",
  "completed",
] as const;
export type Phase = (typeof stages)[number] | "cancelled";
export type Priority = "price" | "time";
export type Filter = "all" | "matched" | "pending";
export type CompanyKey = "primary" | "secondary";
export const companies = {
  primary: { ...ORDER.payer, image: "kontur-stroy.png" },
  secondary: {
    ...ORDER.payer,
    name: "ООО «Север Проект»",
    address: "Учебный адрес, дом 1",
    email: "sever@example.com",
    image: "sever-project.png",
  },
};
export const phaseNames: Record<Phase, string> = {
  empty: "Нет заявок",
  received: "Заявка получена",
  search: "Подбор товаров",
  partial: "Подбор товаров",
  matched: "Подтверждение цен у поставщиков",
  review: "Ждёт согласования",
  approved: "Предложение согласовано",
  paid: "Выполняется",
  completed: "Завершена",
  cancelled: "Заявка отменена",
};
export const ranks: Record<Phase, number> = {
  empty: -1,
  received: 0,
  search: 1,
  partial: 1,
  matched: 2,
  review: 3,
  approved: 4,
  paid: 5,
  completed: 6,
  cancelled: -1,
};
export const steps = [
  "Получена",
  "Подбор",
  "Проверка цен",
  "Согласование",
  "Оплата",
  "Выполняется",
  "Завершена",
];
export interface Offer {
  key: string;
  supplier: string;
  name: string;
  price: number;
  stock: number;
  eta: string;
  tag: string;
}
export interface InvoiceItem {
  id: number;
  clientName: string;
  supplierName: string;
  supplier: string;
  quantity: number;
  unit: string;
  unitPriceKopecks: number;
  lineTotalKopecks: number;
  shippingEta: string;
}
export interface Invoice {
  number: string;
  orderNumber: string;
  companyKey: CompanyKey;
  payer: typeof ORDER.payer;
  items: InvoiceItem[];
  pendingCount: number;
  totalKopecks: number;
}
export interface OrderState {
  phase: Phase;
  count: number;
  priority: Priority;
  filter: Filter;
  expanded: number | null;
  choices: Record<number, string>;
  invoice: Invoice | null;
  cancelledFrom: Phase | null;
}
export function initialOrder(phase: Phase = "empty"): OrderState {
  return {
    phase,
    count: stageCount(phase),
    priority: "price",
    filter: "all",
    expanded: null,
    choices: {},
    invoice: null,
    cancelledFrom: null,
  };
}
export function stageCount(phase: Phase) {
  return phase === "partial"
    ? 9
    : ["matched", "review", "approved", "paid", "completed"].includes(phase)
      ? 10
      : 0;
}
export function effectivePhase(state: OrderState) {
  return state.phase === "cancelled"
    ? (state.cancelledFrom ?? "received")
    : state.phase;
}
export function invoiceIssued(state: OrderState) {
  return ["approved", "paid", "completed"].includes(effectivePhase(state));
}
export function locked(state: OrderState) {
  return state.phase === "cancelled" || invoiceIssued(state);
}
export function pricesConfirmed(state: OrderState) {
  return ["review", "approved", "paid", "completed"].includes(
    effectivePhase(state),
  );
}
export function offersFor(item: Item): Offer[] {
  const price = item.unitPriceKopecks ?? 178500,
    name =
      item.supplierName ??
      "Тройник ПВХ для наружной канализации DN160/110, 45°";
  return [
    {
      key: "base",
      supplier: "СеверСнаб",
      price,
      name,
      stock: item.quantity + 12,
      eta: item.shippingEta ?? "5-7 рабочих дней после оплаты",
      tag: "Дешевле",
    },
    {
      key: "fast",
      supplier: "ТехКомплект",
      price: Math.ceil((price * 1.18) / 100) * 100,
      name,
      stock: item.quantity + 4,
      eta: "1 рабочий день после оплаты",
      tag: "Быстрее",
    },
    {
      key: "short",
      supplier: "СтройПоставка",
      price: Math.floor((price * 0.92) / 100) * 100,
      name,
      stock: Math.max(0, item.quantity - 1),
      eta: "2-3 рабочих дня после оплаты",
      tag: "Не хватает количества",
    },
  ];
}
export const shippingDays = (eta: string) =>
  Number(eta.match(/\d+/g)?.at(-1) ?? 0);
export function bestOffer(item: Item, priority: Priority) {
  return offersFor(item)
    .filter((o) => o.stock >= item.quantity)
    .sort((a, b) =>
      priority === "price"
        ? a.price - b.price || shippingDays(a.eta) - shippingDays(b.eta)
        : shippingDays(a.eta) - shippingDays(b.eta) || a.price - b.price,
    )[0];
}
export function selectedFor(item: Item, state: OrderState) {
  return (
    offersFor(item).find(
      (o) => o.key === state.choices[item.id] && o.stock >= item.quantity,
    ) ?? bestOffer(item, state.priority)
  );
}
export function makeInvoice(
  state: OrderState,
  companyKey: CompanyKey,
): Invoice {
  const items = ORDER.items.slice(0, state.count).map((item) => {
    const offer = selectedFor(item, state);
    return {
      id: item.id,
      clientName: item.clientName,
      supplierName: offer.name,
      supplier: offer.supplier,
      quantity: item.quantity,
      unit: item.unit,
      unitPriceKopecks: offer.price,
      lineTotalKopecks: item.quantity * offer.price,
      shippingEta: offer.eta,
    };
  });
  return {
    number: ORDER.invoice.number,
    orderNumber: ORDER.number,
    companyKey,
    payer: { ...companies[companyKey] },
    items,
    pendingCount: 10 - items.length,
    totalKopecks: items.reduce((sum, item) => sum + item.lineTotalKopecks, 0),
  };
}
export function currentInvoice(state: OrderState, key: CompanyKey) {
  return state.invoice ?? makeInvoice(state, key);
}
export function shippingLabel(items: InvoiceItem[]) {
  if (!items.length) return "Уточняются";
  const ranges = items.map((i) =>
    (i.shippingEta.match(/\d+/g) ?? ["0"]).map(Number),
  );
  const low = Math.max(...ranges.map((r) => r[0])),
    high = Math.max(...ranges.map((r) => r.at(-1) ?? 0));
  return `${low === high ? low : `${low}–${high}`} раб. ${high === 1 ? "день" : high < 5 ? "дня" : "дней"}`;
}
export function description(state: OrderState): [string, string] {
  const descriptions: Record<Phase, [string, string]> = {
    empty: ["Заявок пока нет", ""],
    received: [
      "Заявка получена",
      "Проверяем список из 10 позиций. Подбор товаров начнётся автоматически.",
    ],
    search: [
      "Подбираем товары",
      `Найдено ${state.count} из 10 позиций. Сравниваем предложения, наличие и сроки отгрузки.`,
    ],
    partial: [
      "Подобрано 9 из 10 позиций",
      "Найденные товары уже можно посмотреть.",
    ],
    matched: [
      "Все товары найдены",
      "Проверяем цены и наличие у поставщиков. После подтверждения можно согласовать предложение.",
    ],
    review: [
      "Проверьте предложение",
      "Цены и наличие подтверждены. Проверьте товары и сроки, затем согласуйте предложение.",
    ],
    approved: [
      "Предложение согласовано",
      "Подбор завершён. Следующий шаг – оплата счёта.",
    ],
    paid: [
      "Выполняется",
      "Оплата получена. Товары комплектуются и доставляются покупателю.",
    ],
    completed: [
      "Завершена",
      "Заявка выполнена. Все этапы обработки завершены.",
    ],
    cancelled: ["Заявка отменена", "Дальнейшая обработка остановлена."],
  };
  return descriptions[state.phase];
}
