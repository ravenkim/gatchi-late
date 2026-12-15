import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { Merchant } from "./screens/Merchant";
import { Seoul } from "./screens/Seoul";
import { Tonight } from "./screens/Tonight";
import { demo, resetDemo } from "./store";

const ROUTES = [
  { hash: "#/", label: "사장님", el: <Merchant /> },
  { hash: "#/tonight", label: "오늘 밤 골목", el: <Tonight /> },
  { hash: "#/seoul", label: "서울시", el: <Seoul /> },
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

function App() {
  const [hash, setHash] = useState(location.hash || "#/");
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onHash = () => (setHash(location.hash || "#/"), setMenu(false), window.scrollTo(0, 0));
    const onScroll = () => setScrolled(window.scrollY > 4);
    addEventListener("hashchange", onHash);
    addEventListener("scroll", onScroll, { passive: true });
    return () => (removeEventListener("hashchange", onHash), removeEventListener("scroll", onScroll));
  }, []);
  const route = ROUTES.find((r) => r.hash === hash) ?? ROUTES[0];
  useEffect(() => {
    document.title = `${route.label} — 같이 늦게`;
  }, [route]);

  return (
    <>
      <header className={`bar${scrolled ? " scrolled" : ""}`}>
        <div className="bar-in">
          <a className="brand" href="#/">
            <Mark />
            같이 늦게
          </a>
          <nav className={`links${menu ? " open" : ""}`} aria-label="화면">
            {ROUTES.map((r) => (
              <a key={r.hash} href={r.hash} aria-current={r.hash === route.hash ? "page" : undefined}>
                {r.label}
              </a>
            ))}
          </nav>
          <div className="scope">
            <span>종로구 삼청동</span>
            <button className="btn-text" onClick={resetDemo}>
              데모 초기화
            </button>
          </div>
          <button className="menu-btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {menu ? "닫기" : "메뉴"}
          </button>
        </div>
      </header>
      {route.el}
      <footer className="foot">
        <p>
          데모 — 약속은 실제 가게가 한 것이 아니에요. 가게 위치와 업종만 인허가 데이터에서 가져와 도로명주소로 표시했어요.
        </p>
        <p>{demo.meta.sources.join(" · ")}</p>
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
