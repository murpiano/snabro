import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { phaseNames, useCurrentOrder } from "@/entities/order";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { Lifecycle } from "./layout";
export function StatusDisclosure() {
  const o = useCurrentOrder(),
    [open, setOpen] = useState(false),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hold = () => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(true);
  };
  const leave = () => {
    timer.current = setTimeout(() => {
      setOpen(false);
    }, 200);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="status-trigger"
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") hold();
          }}
          onPointerLeave={leave}
        >
          {["search", "partial", "matched", "review"].includes(o.phase) && (
            <LoaderCircle className="spinner" />
          )}
          {phaseNames[o.phase]}
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Этапы заявки"
        className="w-72"
        align="start"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
        }}
        onPointerEnter={hold}
        onPointerLeave={leave}
      >
        <Lifecycle vertical />
        <a className="text-primary mt-4 block text-sm" href="#order/853933">
          Открыть заявку →
        </a>
      </PopoverContent>
    </Popover>
  );
}
