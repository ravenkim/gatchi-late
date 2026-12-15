import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { Join } from "./screens/Join";
import { Merchant } from "./screens/Merchant";
import { Seoul } from "./screens/Seoul";
import { Stage } from "./screens/Stage";
import { Tonight } from "./screens/Tonight";
import { demo } from "./store";
import { enterRoom, href, parseHash, resetLocal, useSync } from "./sync";

// 주소: #/경로?room=K7QX — room이 있으면 공유 방 모드 (docs/design.md §4.4)
const ROUTES = [
  { path: "/", label: "사장님", el: () => <Merchant /> },
  { path: "/tonight", label: "오늘 밤 골목", el: () => <Tonight /> },
  { path: "/seoul", label: "서울시", el: () => <Seoul /> },
];

function Mark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#2a2826" />
      <rect x="5" y="9" width="5" height="9" fill="#f2b33d" />
      <rect x="14" y="6" width="5" height="12" fill="#f2b33d" />
    </svg>
  );
}

enterRoom(parseHash(location.hash).room); // 첫 화면 전에 방 모드 시작
function useRoute() {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const onHash = () => {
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

function App() {
  const { path, room } = useRoute();
  const sync = useSync();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setMenu(false), [path, room]);

  const route = ROUTES.find((r) => r.path === path);
  const label = path === "/stage" ? "발표" : path === "/join" ? "참여" : (route ?? ROUTES[0]).label;
  useEffect(() => {
    document.title = `${label} — 같이 늦게`;
  }, [label]);

  if (path === "/stage") return <Stage room={room} />;

  return (
    <>
      <header className={`bar${scrolled ? " scrolled" : ""}`}>
        <div className="bar-in">
          <a className="brand" href={href("/", room)}>
            <Mark />
            같이 늦게
          </a>
          <nav className={`links${menu ? " open" : ""}`} aria-label="화면">
            {ROUTES.map((r) => (
              <a key={r.path} href={href(r.path, room)} aria-current={r.path === path ? "page" : undefined}>
                {r.label}
              </a>
            ))}
          </nav>
          <div className="scope">
            <span>종로구 삼청동</span>
            {room ? (
              <span className="pill pill-neutral num" title="공유 방 — 같은 방의 모든 기기가 같은 약속을 봐요">방 {room}</span>
            ) : (
              <button className="btn-text" onClick={resetLocal}>
                데모 초기화
              </button>
            )}
          </div>
          <button className="menu-btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {menu ? "닫기" : "메뉴"}
          </button>
        </div>
        {room && (sync.status === "offline" || sync.status === "nostore") && (
          <div className="band" role="status">
            연결이 끊겼어요{sync.lastOk ? ` · 마지막 반영 ${new Date(sync.lastOk).toLocaleTimeString("ko-KR", { hour12: false })}` : ""} · 다시 시도 중
          </div>
        )}
      </header>
      {path === "/join" ? <Join /> : (route ?? ROUTES[0]).el()}
      <footer className="foot">
        <p>
          데모 — 약속은 실제 가게가 한 것이 아니에요. 가게 위치와 업종만 인허가 데이터에서 가져와 도로명주소로 표시했어요.
        </p>
        <p>출처: {demo.meta.sources.join(" · ")}</p>
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
