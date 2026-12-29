import { useRef, useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import {
  currentInvoice,
  pricesConfirmed,
  useCurrentOrder,
  useOrderStore,
} from "@/entities/order";
import { Button } from "@/shared/ui/button";
export function InvoiceDownload({ compact = false }: { compact?: boolean }) {
  const o = useCurrentOrder(),
    key = useOrderStore((s) => s.company),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    inFlight = useRef(false);
  const ready = o.count === 10 && pricesConfirmed(o);
  async function download() {
    if (inFlight.current || !ready) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    const snapshot = currentInvoice(o, key);
    try {
      const { createInvoicePdf } = await import("./pdf");
      const blob = await createInvoicePdf(snapshot);
      const url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = `invoice-${snapshot.companyKey}-${snapshot.number}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 60000);
    } catch {
      setError(
        "Не удалось создать счёт. Проверьте соединение и попробуйте ещё раз.",
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <div className={compact ? "" : "invoice-download"}>
      <Button
        variant={compact ? "ghost" : "default"}
        className={
          compact
            ? "invoice-link"
            : "w-full min-h-12 disabled:bg-secondary disabled:text-muted-foreground disabled:opacity-100"
        }
        onClick={() => {
          void download();
        }}
        disabled={!ready || busy}
        aria-busy={busy}
      >
        {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
        {!ready ? "Счёт ещё не готов" : busy ? "Готовим счёт…" : "Скачать счёт"}
      </Button>
      {error && (
        <p role="alert" className="invoice-error">
          {error}
        </p>
      )}
    </div>
  );
}
