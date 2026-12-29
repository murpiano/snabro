import { Fragment, useRef, useState } from "react";
import { ChevronDown, LoaderCircle } from "lucide-react";
import {
  ORDER,
  bestOffer,
  currentInvoice,
  description,
  effectivePhase,
  invoiceIssued,
  locked,
  makeInvoice,
  offersFor,
  pricesConfirmed,
  selectedFor,
  shippingLabel,
  useCurrentOrder,
  useOrderStore,
  type Filter,
  type Item,
  type Priority,
} from "@/entities/order";
import { InvoiceDownload } from "@/features/invoice";
import { money, etaShort } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { Lifecycle } from "@/widgets/layout";
function CancelRequest() {
  const s = useOrderStore(),
    [open, setOpen] = useState(false),
    wasRunning = useRef(false),
    safe = useRef<HTMLButtonElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button
        variant="outline"
        className="cancel-request"
        ref={trigger}
        onClick={() => {
          wasRunning.current = s.running;
          s.setRunning(false);
          setOpen(true);
        }}
      >
        Отменить заявку
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value && wasRunning.current) s.setRunning(true);
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const target =
              trigger.current ?? document.getElementById("order-status");
            target?.focus();
          }}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            safe.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Отменить заявку № 853933?</DialogTitle>
            <DialogDescription>
              Дальнейшая обработка остановится. Выбранные товары и выданный счёт
              останутся в истории.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              ref={safe}
              variant="outline"
              onClick={() => {
                setOpen(false);
                if (wasRunning.current) s.setRunning(true);
              }}
            >
              Продолжить работу
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                wasRunning.current = false;
                s.cancel();
                setOpen(false);
              }}
            >
              Отменить заявку
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
function Offers({ item }: { item: Item }) {
  const o = useCurrentOrder(),
    choose = useOrderStore((s) => s.choose),
    ready = item.id <= o.count;
  return (
    <tr className="offers-row" id={`offers-${item.id}`}>
      <td colSpan={6}>
        <div className="offers-box">
          {ready ? (
            <fieldset>
              <legend>Предложения поставщиков</legend>
              <div className="offer-options">
                {offersFor(item).map((offer) => {
                  const insufficient = offer.stock < item.quantity,
                    selected = selectedFor(item, o).key === offer.key;
                  return (
                    <label
                      key={offer.key}
                      className={`offer-option ${selected ? "selected" : ""} ${insufficient ? "unavailable" : ""}`}
                    >
                      <input
                        type="radio"
                        name={`offer-${item.id}`}
                        value={offer.key}
                        checked={selected}
                        disabled={locked(o) || insufficient}
                        onChange={() => {
                          choose(item.id, offer.key);
                        }}
                      />
                      <span className="offer-name">
                        <strong>{offer.supplier}</strong>
                        <span>{offer.name}</span>
                        <span className="offer-tag">{offer.tag}</span>
                      </span>
                      <span>
                        <span className="cell-note">В наличии</span>
                        {offer.stock} {item.unit}
                      </span>
                      <span>
                        <span className="cell-note">За единицу</span>
                        <strong>{money(offer.price)}</strong>
                      </span>
                      <span>
                        <span className="cell-note">После оплаты</span>
                        {etaShort(offer.eta)}
                      </span>
                    </label>
                  );
                })}
              </div>
              {invoiceIssued(o) && (
                <p className="helper mt-3">
                  Выбор зафиксирован при согласовании предложения.
                </p>
              )}
            </fieldset>
          ) : (
            <div className="flex gap-3 items-center">
              {o.phase !== "cancelled" && <LoaderCircle className="spinner" />}
              <div>
                <strong>
                  {o.phase === "cancelled"
                    ? "Подбор остановлен"
                    : "Ищем предложения поставщиков"}
                </strong>
                {o.phase !== "cancelled" && (
                  <p>
                    Количество уже учтено. Цена и срок отгрузки появятся после
                    подбора.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}
function ProductRows() {
  const o = useCurrentOrder(),
    expand = useOrderStore((s) => s.expand);
  const items = ORDER.items.filter(
    (item) =>
      o.filter === "all" ||
      (o.filter === "matched" ? item.id <= o.count : item.id > o.count),
  );
  if (!items.length)
    return (
      <tr>
        <td colSpan={6} className="no-results">
          Нет позиций в этой категории.
        </td>
      </tr>
    );
  return items.map((item) => {
    const ready = item.id <= o.count,
      offer = selectedFor(item, o),
      expanded = o.expanded === item.id;
    return (
      <Fragment key={item.id}>
        <tr
          className={`item-row ${expanded ? "expanded" : ""}`}
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest("button,a,input"))
              expand(item.id);
          }}
        >
          <td className="number-cell" data-label="№">
            {item.id}
          </td>
          <td className="product-cell">
            <button
              className="product-toggle"
              onClick={() => {
                expand(item.id);
              }}
              aria-expanded={expanded}
              aria-controls={expanded ? `offers-${item.id}` : undefined}
            >
              <span>
                <strong>
                  {ready ? (
                    offer.name
                  ) : o.phase === "cancelled" ? (
                    "Подбор остановлен"
                  ) : (
                    <span className="search-label">
                      <LoaderCircle className="spinner" />
                      {o.phase === "received"
                        ? "Ожидает подбора"
                        : "Ищем подходящий товар"}
                    </span>
                  )}
                </strong>
                <span className="original">В заявке: {item.clientName}</span>
                {ready && (
                  <span className="supplier-note">
                    {offer.supplier}{" "}
                    <span className="offer-count">3 предложения</span>
                  </span>
                )}
              </span>
              <ChevronDown size={16} />
            </button>
          </td>
          <td data-label="Количество">
            {item.quantity} {item.unit}
          </td>
          <td data-label="Цена за ед.">
            {ready ? (
              <strong>{money(offer.price)}</strong>
            ) : (
              <span className="unknown">
                {o.phase === "cancelled" ? "—" : "Уточняется"}
              </span>
            )}
          </td>
          <td data-label="Сумма">
            <strong>{ready ? money(offer.price * item.quantity) : "—"}</strong>
          </td>
          <td data-label="Отгрузка">
            {ready ? (
              etaShort(offer.eta)
            ) : (
              <span className="unknown">
                {o.phase === "cancelled" ? "—" : "Уточняется"}
              </span>
            )}
          </td>
        </tr>
        {expanded && <Offers item={item} />}
      </Fragment>
    );
  });
}
export function OrderPage() {
  const o = useCurrentOrder(),
    s = useOrderStore();
  const [heading, text] = description(o),
    invoice = currentInvoice(o, s.company),
    active = !["empty", "completed", "cancelled"].includes(o.phase);
  if (o.phase === "empty")
    return (
      <div className="empty-state">
        <h1>Заявка ещё не поступила</h1>
        <p>Она появится после запуска сценария.</p>
        <Button variant="outline" asChild>
          <a href="#orders">Все заявки</a>
        </Button>
      </div>
    );
  return (
    <>
      <div className="title detail-title">
        <h1>Заявка № 853933</h1>
        <div className="detail-meta">
          <span>10 позиций</span>
          <span>Наружная канализация</span>
        </div>
      </div>
      <div className="summary-cards">
        <section className="status-card">
          <div className="status-heading">
            <div>
              <h2 id="order-status" tabIndex={-1}>
                {heading}
              </h2>
              <p>{text}</p>
            </div>
            {active && <CancelRequest />}
          </div>
          <Lifecycle />
        </section>
        <section className="bill-card" aria-label="Стоимость и счёт">
          <div className="bill-summary">
            <div>
              <span className="bill-label">Сумма:</span>
              <div
                className={`amount ${pricesConfirmed(o) ? "" : "calculating"}`}
              >
                {money(invoice.totalKopecks)}
              </div>
            </div>
            <div className="bill-action">
              {o.phase === "review" ? (
                <Button
                  variant="outline"
                  className="action-attention"
                  onClick={s.approve}
                >
                  Подтвердить предложение
                </Button>
              ) : o.phase === "approved" ? (
                <Button
                  variant="outline"
                  className="action-attention"
                  onClick={s.pay}
                >
                  Подтвердить оплату
                </Button>
              ) : !pricesConfirmed(o) && o.phase !== "cancelled" ? (
                <span>Идёт расчёт</span>
              ) : null}
            </div>
            <p
              className={`bill-total-note ${pricesConfirmed(o) || o.phase === "cancelled" ? "invisible" : ""}`}
            >
              Сумма по найденным товарам. Итог может измениться.
            </p>
          </div>
          <div className="bill-footer">
            <div
              className={`payment-line ${invoiceIssued(o) ? "" : "invisible"}`}
            >
              <span>Оплата</span>
              <strong>
                {effectivePhase(o) === "approved"
                  ? o.phase === "cancelled"
                    ? "Отменена"
                    : "Ожидается"
                  : "Получена"}
              </strong>
            </div>
            <div className="payment-line">
              <span>Сроки</span>
              <strong
                className={pricesConfirmed(o) ? "" : "estimate"}
                title="Отгрузка после оплаты. Общий срок по последней отгрузке выбранных товаров."
              >
                {shippingLabel(invoice.items)}
              </strong>
            </div>
            <InvoiceDownload />
          </div>
        </section>
      </div>
      <section className="product-list">
        <div className="detail-toolbar">
          <h2>Состав заявки</h2>
          <div
            className="selection-priority"
            role="group"
            aria-label="Приоритет подбора"
          >
            {(["price", "time"] as Priority[]).map((priority) => {
              const preview = makeInvoice(
                  { ...o, priority, choices: {} },
                  s.company,
                ),
                selected = ORDER.items
                  .slice(0, o.count)
                  .every(
                    (item) =>
                      selectedFor(item, o).key ===
                      bestOffer(item, priority).key,
                  );
              return (
                <button
                  key={priority}
                  disabled={locked(o)}
                  aria-pressed={selected}
                  onClick={() => {
                    s.setPriority(priority);
                  }}
                >
                  {priority === "price" ? "Цена" : "Сроки"}{" "}
                  <span>
                    {priority === "price"
                      ? money(preview.totalKopecks)
                      : shippingLabel(preview.items)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="filters" role="group" aria-label="Фильтр позиций">
            {(
              [
                ["all", "Все", 10],
                ["matched", "Подобраны", o.count],
                ["pending", "В подборе", 10 - o.count],
              ] as [Filter, string, number][]
            ).map(([key, label, count]) => (
              <button
                key={key}
                aria-pressed={o.filter === key}
                onClick={() => {
                  s.setFilter(key);
                }}
              >
                {label} <span>{count}</span>
              </button>
            ))}
          </div>
        </div>
        <table className="products-table">
          <thead>
            <tr>
              {[
                "№",
                "Товар",
                "Количество",
                "Цена за ед.",
                "Сумма",
                "Отгрузка",
              ].map((label, i) => (
                <th
                  scope="col"
                  key={label}
                  className={
                    i === 0 ? "number-cell" : i === 1 ? "product-cell" : ""
                  }
                >
                  {label}
                  {i === 5 && <span className="cell-note">после оплаты</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <ProductRows />
          </tbody>
        </table>
      </section>
    </>
  );
}
