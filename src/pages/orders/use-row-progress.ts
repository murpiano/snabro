import { useEffect, useRef } from "react";
import { useCurrentOrder, useOrderStore } from "@/entities/order";
/** Keep the visible fill when the demonstration pauses or changes stages. */
export function useRowProgress(route: string) {
  const row = useRef<HTMLTableRowElement>(null),
    animation = useRef<Animation | null>(null),
    previous = useRef("");
  const o = useCurrentOrder(),
    company = useOrderStore((s) => s.company),
    running = useOrderStore((s) => s.running),
    signature = `${company}/${o.phase}/${o.count}`;
  useEffect(() => {
    const element = row.current;
    if (!element) return;
    const target = {
      empty: 0,
      received: 0,
      search: 10 + o.count * 4,
      partial: 50,
      matched: 65,
      review: 75,
      approved: 85,
      paid: 99,
      completed: 0,
      cancelled: 0,
    }[o.phase];
    const from = getComputedStyle(element).backgroundSize;
    if (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      ["completed", "cancelled"].includes(o.phase)
    ) {
      element.style.backgroundSize = `${target}% 100%`;
      return;
    }
    const active = useOrderStore.getState().running;
    const duration = active
      ? o.phase === "partial"
        ? 9000
        : ["review", "approved"].includes(o.phase)
          ? 7200
          : o.phase === "search"
            ? 1200
            : 3000
      : 900;
    const movement = element.animate(
      [{ backgroundSize: from }, { backgroundSize: `${target}% 100%` }],
      { duration, fill: "forwards", easing: "linear" },
    );
    animation.current = movement;
    return () => {
      element.style.backgroundSize = getComputedStyle(element).backgroundSize;
      movement.cancel();
      animation.current = null;
    };
  }, [o.phase, o.count, company, route]);
  useEffect(() => {
    if (previous.current === signature) {
      if (running) animation.current?.play();
      else animation.current?.pause();
    }
    previous.current = signature;
  }, [running, signature]);
  return row;
}
