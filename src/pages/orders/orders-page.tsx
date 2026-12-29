import { useRowProgress } from "./use-row-progress";
import { ArrowRight } from "lucide-react";
import {
  companies,
  currentInvoice,
  effectivePhase,
  invoiceIssued,
  pricesConfirmed,
  useCurrentOrder,
  useOrderStore,
} from "@/entities/order";
import { InvoiceDownload } from "@/features/invoice";
import { Button } from "@/shared/ui/button";
import { money } from "@/shared/lib/utils";
import { StatusDisclosure, Sidebar } from "@/widgets/layout";
const titles: Record<string, string> = {
  orders: "Все заявки",
  "orders/work": "В работе",
  "orders/approval": "Требуют решения",
  "orders/completed": "Завершены",
  "orders/cancelled": "Отменены",
};
const emptyMessages: Record<string, string> = {
  "orders/work": "Заявок в работе нет",
  "orders/approval": "Заявок, требующих вашего решения, нет",
  "orders/completed": "Завершённых заявок нет",
  "orders/cancelled": "Отменённых заявок нет",
};
export function OrdersPage({ route }: { route: string }) {
  const s = useOrderStore(),
    o = useCurrentOrder(),
    company = companies[s.company],
    invoice = currentInvoice(o, s.company);
  const active = !["empty", "completed", "cancelled"].includes(o.phase);
  const visible =
    o.phase !== "empty" &&
    (route === "orders" ||
      (route === "orders/work" && active && o.phase !== "review") ||
      (route === "orders/approval" &&
        ["review", "approved"].includes(o.phase)) ||
      (route === "orders/completed" && o.phase === "completed") ||
      (route === "orders/cancelled" && o.phase === "cancelled"));
  const row = useRowProgress(route);
  return (
    <div className="cabinet-layout">
      <Sidebar route={route} />
      <div className="cabinet-content">
        {route === "company" ? (
          <>
            <div className="title">
              <h1>Реквизиты компании</h1>
            </div>
            <section className="orders-section">
              <table className="company-table">
                <tbody>
                  {[
                    ["Название", company.name],
                    ["ИНН", company.inn],
                    ["КПП", company.kpp],
                    ["Адрес", company.address],
                    ["Email", company.email],
                  ].map(([label, value]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <p className="helper mt-4">{company.note}</p>
          </>
        ) : route === "documents" ? (
          <>
            <div className="title">
              <h1>Счета</h1>
            </div>
            <section className="orders-section">
              {invoiceIssued(o) ? (
                <table className="documents-table">
                  <thead>
                    <tr>
                      {["Документ", "Заявка", "Сумма", "Статус", "Файл"].map(
                        (x) => (
                          <th key={x} scope="col">
                            {x}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td data-label="Документ">
                        <strong>Учебный счёт № {invoice.number}</strong>
                        <span className="cell-note">
                          Позиций: {invoice.items.length}
                        </span>
                      </td>
                      <td data-label="Заявка">
                        <a href="#order/853933">№ 853933</a>
                      </td>
                      <td data-label="Сумма">
                        <strong>{money(invoice.totalKopecks)}</strong>
                      </td>
                      <td data-label="Статус">
                        {o.phase === "cancelled"
                          ? "Отменён"
                          : effectivePhase(o) === "approved"
                            ? "Требует оплаты"
                            : "Оплачено"}
                      </td>
                      <td data-label="Файл">
                        <InvoiceDownload compact />
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <div className="empty-state">
                  <h2>Документов пока нет</h2>
                  <p>Здесь появятся счета по заявкам компании.</p>
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            <div className="title">
              <h1>Мои заявки</h1>
              <p>От получения заявки до согласованного предложения.</p>
            </div>
            <section className="orders-section">
              <div className="orders-toolbar">
                <h2>
                  {titles[route] ?? titles.orders}{" "}
                  <span className="count-badge">{+visible}</span>
                </h2>
              </div>
              <table className="orders-table">
                <colgroup>
                  {[16, 23, 11, 18, 27, 5].map((n, i) => (
                    <col key={i} style={{ width: `${n}%` }} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    {[
                      "Заявка",
                      "Описание",
                      "Подобрано",
                      "Сумма",
                      "Обработка",
                      "",
                    ].map((x, i) => (
                      <th key={i} scope="col">
                        {x || <span className="sr-only">Открыть</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible ? (
                    <tr
                      className="order-row"
                      ref={row}
                      onClick={(e) => {
                        if (!(e.target as HTMLElement).closest("a,button"))
                          location.hash = "order/853933";
                      }}
                    >
                      <td data-label="Заявка">
                        <a className="order-link" href="#order/853933">
                          № 853933
                        </a>
                      </td>
                      <td data-label="Описание">
                        <strong>Трубы и комплектующие</strong>
                        <span className="cell-note">Наружная канализация</span>
                      </td>
                      <td data-label="Подобрано">
                        <strong>{o.count} из 10</strong>
                      </td>
                      <td data-label="Сумма">
                        <strong
                          className={pricesConfirmed(o) ? "" : "calculating"}
                        >
                          {money(invoice.totalKopecks)}
                        </strong>
                        {!pricesConfirmed(o) && o.phase !== "cancelled" && (
                          <span className="cell-note">Идёт расчёт</span>
                        )}
                      </td>
                      <td data-label="Обработка">
                        <StatusDisclosure />
                        {["review", "approved", "paid"].includes(o.phase) && (
                          <a
                            className="cell-note attention"
                            href="#order/853933"
                          >
                            {o.phase === "review"
                              ? "Проверьте предложение"
                              : o.phase === "approved"
                                ? "Ждёт оплаты"
                                : "Оплата получена"}
                          </a>
                        )}
                      </td>
                      <td className="open-cell">
                        <a
                          href="#order/853933"
                          aria-label="Открыть заявку 853933"
                        >
                          <ArrowRight size={18} />
                        </a>
                      </td>
                    </tr>
                  ) : (
                    <tr>
                      <td colSpan={6}>
                        <div className="empty-state">
                          <h2>{emptyMessages[route] ?? "Заявок пока нет"}</h2>
                          {route === "orders" && (
                            <Button
                              variant="outline"
                              onClick={() => {
                                s.setStage("received");
                                s.setRunning(true);
                              }}
                            >
                              Получить заявку
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
