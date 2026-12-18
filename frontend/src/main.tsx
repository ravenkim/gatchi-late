import { StrictMode, Suspense, lazy, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { tabOf } from "./app/nav";
import { Shell } from "./app/Shell";
import { Biz } from "./screens/Biz";
import { Gate } from "./screens/Gate";
import { Join } from "./screens/Join";
import { Merchant } from "./screens/Merchant";
import { Seoul } from "./screens/Seoul";
import { SeoulPopup } from "./screens/SeoulPopup";
import { SeoulPopupAdd } from "./screens/SeoulPopupAdd";
import { SeoulApprove } from "./screens/SeoulApprove";
import { Stage } from "./screens/Stage";
import { Tonight } from "./screens/Tonight";
import { enterRoom, href, parseHash } from "./sync";

// 3D(three.js)는 처음 열 때만 받는다
const Twin = lazy(() => import("./screens/Twin").then((m) => ({ default: m.Twin })));
// 전체 화면 흐름 지도(React Flow)도 열 때만 받는다
const Flows = lazy(() => import("./screens/Flows").then((m) => ({ default: m.Flows })));
// 서비스 소개(발표 슬라이드)도 열 때만 받는다
const About = lazy(() => import("./screens/About").then((m) => ({ default: m.About })));

// 주소: #/경로?room=K7QX — room이 있으면 공유 방 모드 (docs/design.md §4.4), 화면 목록은 docs/product-plan.md §4
const TITLES: Record<string, string> = {
  "/": "같이 늦게 — 골목 공동 연장 영업",
  "/owner": "사장님 — 같이 늦게",
  "/tonight": "오늘 밤 — 같이 늦게",
  "/seoul": "서울시 — 같이 늦게",
  "/twin": "3D 관제 — 같이 늦게",
  "/biz": "기업 · 팝업 공고 — 같이 늦게",
  "/join": "참여 — 같이 늦게",
  "/stage": "발표 — 같이 늦게",
  "/flows": "전체 화면 흐름 — 같이 늦게",
  "/about": "서비스 소개 — 같이 늦게",
};

/** 예선 때 사장님 화면이 '/'였다 — 방 링크(#/?room=X)로 오면 사장님 화면으로 보낸다 */
function legacy(hash: string): string | null {
  const r = parseHash(hash);
  return r.path === "/" && r.room ? href("/owner", r.room) : null;
}

const first = legacy(location.hash);
if (first) history.replaceState(null, "", first);
enterRoom(parseHash(location.hash).room); // 첫 화면 전에 방 모드 시작

function useRoute() {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const onHash = () => {
      const to = legacy(location.hash);
      if (to) history.replaceState(null, "", to);
      const r = parseHash(location.hash);
      enterRoom(r.room);
      setRoute(r);
      window.scrollTo(0, 0);
    };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);
  return route;
}

function Loading() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center text-muted-foreground" role="status">
      불러오는 중…
    </div>
  );
}

function App() {
  const route = useRoute();
  const { path, room, tab } = route;
  useEffect(() => {
    document.title = TITLES[path] ?? TITLES["/"];
  }, [path]);

  if (path === "/stage") return <Stage room={room} />;
  // 슬라이드는 머리줄·푸터 없이 무대만 (1920×1080을 창에 맞춰 줄인다)
  if (path === "/about")
    return (
      <Suspense fallback={<Loading />}>
        <About />
      </Suspense>
    );

  const page =
    path === "/owner" ? <Merchant tab={tabOf(path, tab)} />
    : path === "/tonight" ? <Tonight tab={tabOf(path, tab)} area={route.area} spot={route.spot} ev={route.ev} />
    : path === "/seoul" ? (tabOf(path, tab) === "popup" ? <SeoulPopup notice={route.notice} /> : tabOf(path, tab) === "post" ? <SeoulPopupAdd /> : tabOf(path, tab) === "approve" ? <SeoulApprove /> : <Seoul />)
    : path === "/biz" ? <Biz tab={tabOf(path, tab)} notice={route.notice} />
    : path === "/join" ? <Join />
    : path === "/flows" ? (
      <Suspense fallback={<Loading />}>
        <Flows />
      </Suspense>
    )
    : path === "/twin" ? (
      <Suspense fallback={<Loading />}>
        <Twin area={route.area} spot={route.spot} tab={tabOf(path, tab)} />
      </Suspense>
    )
    : <Gate room={room} />;

  return (
    <Shell path={path} tab={tab} room={room} bare={(path === "/twin" && tabOf(path, tab) !== "add") || path === "/flows"}>
      {page}
    </Shell>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TooltipProvider delayDuration={300}>
      <App />
    </TooltipProvider>
  </StrictMode>,
);
