import { useLayoutEffect, useRef } from "react";
import { stages, useCurrentOrder, useOrderStore } from "@/entities/order";

/** Animate forward only; rewinds and new rows start at their exact stage. */
export function useRowProgress(route: string) {
  const row = useRef<HTMLTableRowElement>(null);
  const animation = useRef<Animation | null>(null);
  const automatic = useRef(false);
  const previous = useRef<{
    element: HTMLTableRowElement;
    company: string;
    target: number;
    stage: number;
  } | null>(null);
  const o = useCurrentOrder();
  const company = useOrderStore((s) => s.company);
  const running = useOrderStore((s) => s.running);

  useLayoutEffect(() => {
    const element = row.current;
    if (!element) {
      previous.current = null;
      return;
    }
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
    const stage = stages.findIndex((phase) => phase === o.phase);
    const last = previous.current;
    const from =
      Number.parseFloat(getComputedStyle(element).backgroundSize) || 0;
    previous.current = { element, company, target, stage };
    const active = useOrderStore.getState().running;
    automatic.current = active;

    if (
      last?.element !== element ||
      last.company !== company ||
      stage < last.stage ||
      target < last.target ||
      target <= from ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      ["received", "completed", "cancelled"].includes(o.phase)
    ) {
      element.style.backgroundSize = `${target}% 100%`;
      return;
    }
    const duration = active
      ? o.phase === "partial"
        ? 3000
        : ["review", "approved"].includes(o.phase)
          ? 7200
          : o.phase === "search"
            ? 1200
            : 3000
      : 900;
    const movement = element.animate(
      [
        { backgroundSize: `${from}% 100%` },
        { backgroundSize: `${target}% 100%` },
      ],
      { duration, fill: "forwards", easing: "linear" },
    );
    animation.current = movement;
    return () => {
      element.style.backgroundSize = getComputedStyle(element).backgroundSize;
      movement.cancel();
      animation.current = null;
    };
  }, [o.phase, o.count, company, route]);

  useLayoutEffect(() => {
    const movement = animation.current;
    if (!movement || movement.playState === "finished") return;
    if (running) {
      automatic.current = true;
      movement.play();
    } else if (automatic.current) movement.pause();
  }, [running]);
  return row;
}
