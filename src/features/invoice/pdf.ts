import type { Invoice } from "@/entities/order";
import type { jsPDF } from "jspdf";
let resources: Promise<[typeof jsPDF, string, string]> | null;
async function loadFont(name: string) {
  const response = await fetch(`${import.meta.env.BASE_URL}fonts/${name}.ttf`);
  if (!response.ok) throw new Error(`Font request failed: ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}

function loadResources() {
  resources ??= Promise.all([
    import("jspdf").then((module) => module.jsPDF),
    loadFont("regular"),
    loadFont("bold"),
  ]).catch((error: unknown) => {
    resources = null;
    throw error;
  });
  return resources;
}

const rubles = (value: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: value % 100 ? 2 : 0,
  })
    .format(value / 100)
    .replace(/[\u00a0\u202f]/g, " ");

export async function createInvoicePdf(invoice: Invoice) {
  const sum = invoice.items.reduce((value, item) => {
    if (
      !Number.isSafeInteger(item.unitPriceKopecks) ||
      item.unitPriceKopecks < 0 ||
      !Number.isSafeInteger(item.lineTotalKopecks) ||
      item.quantity <= 0 ||
      item.lineTotalKopecks !== item.quantity * item.unitPriceKopecks
    ) {
      throw new Error("Invalid invoice item");
    }
    return value + item.lineTotalKopecks;
  }, 0);
  if (!invoice.items.length || sum !== invoice.totalKopecks)
    throw new Error("Invalid invoice total");
  const [jsPDF, regular, bold] = await loadResources();
  const pdf = new jsPDF({
    unit: "pt",
    format: "a4",
    compress: true,
    putOnlyUsedFonts: true,
  });
  pdf.addFileToVFS("regular.ttf", regular);
  pdf.addFileToVFS("bold.ttf", bold);
  pdf.addFont("regular.ttf", "Cabinet", "normal");
  pdf.addFont("bold.ttf", "Cabinet", "bold");
  pdf.setProperties({
    title: `Учебный счёт № ${invoice.number}`,
    author: "Снабро",
  });
  const left = 32,
    right = 563,
    pageBottom = 776;
  const ink = "#111111",
    muted = "#626262",
    green = "#007760";
  const text = (
    value: string | number,
    x: number,
    y: number,
    size = 9,
    weight = "normal",
    color = ink,
    align: "left" | "right" = "left",
  ) => {
    pdf.setFont("Cabinet", weight);
    pdf.setFontSize(size);
    pdf.setTextColor(color);
    pdf.text(String(value), x, y, { align });
  };
  const wrap = (
    value: string,
    width: number,
    size = 9,
    weight = "normal",
  ): string[] => {
    pdf.setFont("Cabinet", weight);
    pdf.setFontSize(size);
    return pdf.splitTextToSize(value, width) as string[];
  };
  const lines = (
    values: string[],
    x: number,
    y: number,
    size = 9,
    color = ink,
    align: "left" | "right" = "left",
  ) => {
    values.forEach((value, i) => {
      text(value, x, y + i * (size + 3), size, "normal", color, align);
    });
    return values.length * (size + 3);
  };
  text("Снабро", left, 45, 18, "bold", green);
  text("Учебный документ", right, 45, 9, "normal", muted, "right");
  text(`Счёт № ${invoice.number}`, left, 78, 18, "bold");
  text(`По заявке № ${invoice.orderNumber}`, left, 99, 10, "normal", muted);
  let y = 124;
  for (const value of [
    `Плательщик: ${invoice.payer.name}`,
    `ИНН: ${invoice.payer.inn}    КПП: ${invoice.payer.kpp}`,
    `Адрес: ${invoice.payer.address}`,
    `Email: ${invoice.payer.email}`,
  ])
    y += lines(wrap(value, right - left, 10), left, y, 10) + 3;
  y += 14;
  const tableHeader = () => {
    pdf.setFillColor("#f2f5f4");
    pdf.rect(left, y - 14, right - left, 27, "F");
    for (const [label, x, align] of [
      ["№", 36, "left"],
      ["Товар и поставщик", 58, "left"],
      ["Кол-во", 319, "right"],
      ["Цена", 391, "right"],
      ["Сумма", 470, "right"],
      ["Отгрузка¹", 559, "right"],
    ] as const)
      text(label, x, y + 3, 8, "bold", muted, align);
    y += 29;
  };
  const nextPage = () => {
    pdf.addPage();
    text(`Счёт № ${invoice.number} – продолжение`, left, 40, 10, "bold");
    y = 69;
    tableHeader();
  };
  tableHeader();
  for (const item of invoice.items) {
    const name = wrap(item.supplierName, 210, 9);
    const original = wrap(`В заявке: ${item.clientName}`, 210, 8);
    const supplier = wrap(item.supplier, 210, 8);
    const eta = wrap(
      item.shippingEta.replace(" после оплаты", "").replaceAll("-", "–"),
      78,
      8,
    );
    const height = Math.max(
      name.length * 12 + original.length * 11 + supplier.length * 11 + 12,
      eta.length * 11 + 15,
    );
    if (y + height > pageBottom) nextPage();
    text(item.id, 36, y, 8, "normal", muted);
    let nameY = y + lines(name, 58, y, 9);
    nameY += lines(original, 58, nameY, 8, muted);
    lines(supplier, 58, nameY, 8, muted);
    text(`${item.quantity} ${item.unit}`, 319, y, 9, "normal", ink, "right");
    text(rubles(item.unitPriceKopecks), 391, y, 9, "normal", ink, "right");
    text(rubles(item.lineTotalKopecks), 470, y, 9, "bold", ink, "right");
    lines(eta, 559, y, 8, ink, "right");
    y += height;
    pdf.setDrawColor("#e5e7e6");
    pdf.line(left, y - 9, right, y - 9);
  }
  if (y + 90 > pageBottom) {
    pdf.addPage();
    y = 50;
    text(`Счёт № ${invoice.number}`, left, y, 10, "bold");
    y += 25;
  }
  text(`Итого: ${rubles(sum)}`, right, y + 15, 15, "bold", ink, "right");
  text(
    `Позиций в счёте: ${invoice.items.length}`,
    left,
    y + 15,
    9,
    "normal",
    muted,
  );
  y += 39;
  text("¹ Срок отгрузки указан после оплаты.", left, y, 8, "normal", muted);
  if (invoice.pendingCount)
    text(
      `Не включено в счёт: ${invoice.pendingCount} поз. без предложения поставщика.`,
      left,
      y + 16,
      8,
      "normal",
      muted,
    );
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    text(
      "Учебный документ. Не предназначен для реальных платежей.",
      left,
      813,
      8,
      "normal",
      muted,
    );
    text(`${page} / ${pages}`, right, 813, 8, "normal", muted, "right");
  }
  return pdf.output("blob");
}
