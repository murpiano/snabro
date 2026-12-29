import type { ComponentProps } from "react";
import { Button } from "./button";
import { cn } from "@/shared/lib/utils";

export function AttentionButton({
  children,
  className,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button
      {...props}
      variant="outline"
      className={cn(
        "action-attention relative min-h-16 w-full px-3 py-2.5 text-[0.81rem] leading-[1.4] font-bold whitespace-normal rounded-[8px] shadow-none hover:bg-[var(--surface-soft)] max-[820px]:px-2 max-[820px]:text-xs",
        className,
      )}
    >
      <span>{children}</span>
      <svg className="action-orbit size-full" aria-hidden="true">
        <rect x="1" y="1" rx="9" pathLength="100" />
      </svg>
    </Button>
  );
}
