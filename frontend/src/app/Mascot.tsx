// 마스코트 반디(반딧불이) — 장식 이미지(alt=""). docs/design-system.md §2.2
import { cn } from "@/lib/utils";

export type Pose = "wave" | "think" | "cheer" | "map" | "watch" | "sleep";

export function Mascot({ pose, className, eager = false }: { pose: Pose; className?: string; eager?: boolean }) {
  return (
    <img
      src={`/mascot/bandi-${pose}.webp`}
      alt=""
      width={512}
      height={512}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={cn("pointer-events-none select-none [[data-theme=contrast]_&]:rounded-full [[data-theme=contrast]_&]:ring-2 [[data-theme=contrast]_&]:ring-foreground", className)}
    />
  );
}
