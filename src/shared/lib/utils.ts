import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
export const money = (value: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: value % 100 ? 2 : 0,
  }).format(value / 100);
export const etaShort = (value: string) =>
  value
    .replace(" после оплаты", "")
    .replace("рабочих дней", "раб. дней")
    .replace("рабочих дня", "раб. дня")
    .replace("рабочий день", "раб. день")
    .replaceAll("-", "–");
