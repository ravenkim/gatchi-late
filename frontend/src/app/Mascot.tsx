// 마스코트 반디(반딧불이 정령, SD 캐릭터) — 장식 이미지(alt=""). docs/design-system.md §2.2
// 테두리는 매팅으로 반투명 처리돼 있고, .mascot이 테마별로 은은한 등불빛 그림자를 깔아 화면에 묻게 한다.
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
      className={cn("mascot pointer-events-none select-none", className)}
    />
  );
}
