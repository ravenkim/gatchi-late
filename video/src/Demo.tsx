// 데모 영상 — 발표 슬라이드(#/about) 전체 + 흐름도 위를 따라가는 카메라 + 화면 아래 한글 자막. 장면은 ../scenes.ts가 원본이다.
import { loadFont } from "@remotion/fonts";
import { AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ACTS, HEIGHT, SCENES, SHORT, SUBTITLE, WIDTH, subtitles, timeline } from "../scenes";
import { VIEW_H, cameraAt, segAt, type Cam } from "./camera";
import { BODY, HEAD, cards, crosses, frames, lines, type Card } from "./layout";

const FONT = "Pretendard";
for (const [weight, name] of [["400", "Regular"], ["500", "Medium"], ["600", "SemiBold"], ["700", "Bold"], ["800", "ExtraBold"]] as const)
  loadFont({ family: FONT, url: staticFile(`fonts/Pretendard-${name}.subset.woff2`), weight });

/** 슬라이드 바탕색과 같은 색 — 슬라이드와 지도가 한 바탕으로 이어진다 */
const BG = "#0e0d0c";
const CARD = "#191817";
const LINE = "#34322f";
const TEXT = "#f4f2ee";
const MUTED = "#a09b93";

const TL = timeline(SCENES);
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const slideSrc = (n: number) => staticFile(`slides/${String(n).padStart(2, "0")}.png`);
/** 슬라이드는 자막 띠 위에 통째로 줄여 놓는다 */
const SLIDE_K = VIEW_H / HEIGHT;

const CardView = ({ c, hot, z }: { c: Card; hot: boolean; z: number }) => (
  <div
    style={{
      position: "absolute", left: c.x, top: c.y, width: c.w, height: c.h, background: CARD, borderRadius: 10, overflow: "hidden", boxSizing: "border-box",
      // 테두리는 그림자로 그린다 — 배율이 커져도 화면에서 같은 굵기가 되게
      border: c.dashed ? `${1.2 / z}px dashed #6a665f` : undefined,
      boxShadow: hot ? `0 0 0 ${2.5 / z}px ${TEXT}` : c.dashed ? undefined : `0 0 0 ${1.2 / z}px ${LINE}`,
    }}
  >
    <div style={{ height: HEAD, display: "flex", alignItems: "center", gap: 6, padding: "0 8px", boxSizing: "border-box" }}>
      <span style={{ background: TEXT, color: BG, fontSize: 10, fontWeight: 800, borderRadius: 4, padding: "1px 6px" }}>{c.id}</span>
      {c.tag ? <span style={{ color: MUTED, fontSize: 9, fontWeight: 600, border: `1px solid ${LINE}`, borderRadius: 4, padding: "0 4px" }}>{c.tag}</span> : null}
      <span style={{ flex: 1 }} />
      <span style={{ color: MUTED, fontSize: 9, fontWeight: 600 }}>{c.phone ? "폰" : "PC"}</span>
    </div>
    <div style={{ height: c.imgH, overflow: "hidden", position: "relative", background: "#000" }}>
      <Img src={staticFile(`shots/${c.img}.jpg`)} style={{ width: c.w, height: c.imgFull, display: "block" }} />
      {c.imgH < c.imgFull ? <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 60, background: `linear-gradient(transparent, ${CARD})` }} /> : null}
    </div>
    <div style={{ height: BODY, padding: "9px 10px", boxSizing: "border-box" }}>
      <div style={{ color: TEXT, fontSize: 15, fontWeight: 700, lineHeight: 1.25, wordBreak: "keep-all" }}>{c.title}</div>
      <div style={{ color: MUTED, fontSize: 10.5, fontWeight: 500, lineHeight: 1.35, marginTop: 4, wordBreak: "keep-all" }}>▸ {c.via}</div>
      <div style={{ color: TEXT, opacity: 0.82, fontSize: 10.5, lineHeight: 1.35, marginTop: 3, wordBreak: "keep-all", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{c.note}</div>
    </div>
  </div>
);

const World = ({ cam, hot, frame, litFrame }: { cam: Cam; hot: Set<string>; frame: number; litFrame: number }) => {
  // 화면 밖 카드는 그리지 않는다(그림은 붙여 둔 채로 — 다시 불러오지 않게)
  const halfW = WIDTH / cam.z / 2 + 200;
  const halfH = VIEW_H / cam.z / 2 + 200;
  const seen = (c: Card) => c.x + c.w > cam.cx - halfW && c.x < cam.cx + halfW && c.y + c.h + 120 > cam.cy - halfH && c.y < cam.cy + halfH;
  const px = (n: number) => n / cam.z;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${WIDTH / 2 - cam.cx * cam.z}px, ${VIEW_H / 2 - cam.cy * cam.z}px) scale(${cam.z})` }}>
      {frames.map((f, i) => (
        <div key={f.key}>
          <div style={{ position: "absolute", left: f.x, top: f.y, width: f.w, height: f.h, boxSizing: "border-box", borderRadius: 28, border: `${px(i === litFrame ? 2.5 : 1.2)}px solid ${i === litFrame ? TEXT : LINE}`, background: i === litFrame ? "rgba(255,255,255,0.035)" : "rgba(255,255,255,0.012)" }} />
          <div style={{ position: "absolute", left: f.x + 8, top: f.y - 250, width: f.w, color: TEXT, opacity: litFrame < 0 || i === litFrame ? 1 : 0.45, fontSize: 132, fontWeight: 800, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>
            <span style={{ color: MUTED, fontWeight: 600, fontSize: 84, marginRight: 28 }}>{i + 1}</span>
            {f.name}
            <span style={{ color: MUTED, fontWeight: 500, fontSize: 64, marginLeft: 32 }}>화면 {f.count}개</span>
          </div>
        </div>
      ))}
      <svg style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} width={1} height={1}>
        {lines.map((l) => (
          <path key={l.id} d={l.d} fill="none" stroke="#77726b" strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeDasharray={l.dashed ? "6 6" : undefined} />
        ))}
        {crosses.map((x) => (
          <path key={x.id} d={x.d} fill="none" stroke={TEXT} strokeOpacity={0.85} strokeWidth={3} vectorEffect="non-scaling-stroke" strokeDasharray="14 10" strokeDashoffset={-frame * 1.2} strokeLinecap="round" />
        ))}
      </svg>
      {[...cards.values()].map((c) => (
        <div key={c.id} style={{ display: seen(c) ? "block" : "none" }}>
          <CardView c={c} hot={hot.has(c.id)} z={cam.z} />
          {c.out.map((o, i) => (
            <div key={o.to} style={{ position: "absolute", left: c.x, top: c.y + c.h + 8 + i * 26, width: c.w + 120, color: TEXT, fontSize: 10.5, fontWeight: 600, whiteSpace: "nowrap" }}>
              <span style={{ display: "inline-block", border: `1px solid ${TEXT}`, borderRadius: 999, padding: "3px 9px", background: BG }}>↳ {o.text}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};

const Slide = ({ n, opacity, scale }: { n: number; opacity: number; scale: number }) => (
  <AbsoluteFill style={{ opacity, background: BG }}>
    <Img src={slideSrc(n)} style={{ position: "absolute", left: (WIDTH - WIDTH * SLIDE_K) / 2, top: 0, width: WIDTH * SLIDE_K, height: VIEW_H, transformOrigin: "50% 45%", transform: `scale(${scale})` }} />
  </AbsoluteFill>
);

export const Demo = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;
  const g = segAt(sec);
  const s = g.s;
  const local = sec - s.start;
  const prev = s.index > 0 ? TL[s.index - 1] : undefined;
  const isSlide = s.shot === "slide";
  const prevSlide = prev?.shot === "slide";

  // 슬라이드가 들어오고 나가는 시간
  const fadeIn = isSlide ? interpolate(local, [0, s.index === 0 ? 0.8 : 0.5], [0, 1], CLAMP) : 0;
  const fadeOut = !isSlide && prevSlide ? interpolate(local, [0, 0.7], [1, 0], CLAMP) : 0;
  const worldOn = !isSlide || (fadeIn < 1 && !!prev && !prevSlide);
  const cam = cameraAt(isSlide && prev ? prev.end - 1 / fps : sec);

  const hot = new Set<string>();
  if (!isSlide && local >= s.move * 0.6) {
    if (s.shot === "pan" && s.card && s.to) {
      const a = Number(s.card.slice(1));
      const b = Number(s.to.slice(1));
      for (let i = a; i <= b; i++) hot.add(s.card[0] + i);
    } else if (s.card) hot.add(s.card);
  }
  const litFrame = s.id === "M01" ? Math.min(frames.length - 1, Math.floor(Math.max(0, local - 1.5) / 1.5)) : -1;

  // 승인을 누르면 어두워지고(L02), 삼청로에 닿으면 밝아진다(L03)
  const dim = s.id === "L02" ? interpolate(local, [6.5, 6.8], [0, 0.82], CLAMP) : s.id === "L03" ? interpolate(local, [s.move - 0.2, s.move + 1.1], [0.82, 0], CLAMP) : 0;

  const act = ACTS.find((a) => a.key === s.act);
  const where = s.shot === "cross" ? `${s.from} → ${s.card}` : s.shot === "pan" ? `${s.card} → ${s.to}` : s.card;
  const sub = subtitles(s).find((u) => local < u.end) ?? subtitles(s).at(-1);
  const subOpacity = sub ? interpolate(local, [sub.start, sub.start + SUBTITLE.fade, sub.end - SUBTITLE.fade, sub.end], [0, 1, 1, sub.end >= s.sec ? 1 : 0], CLAMP) : 0;

  return (
    <AbsoluteFill style={{ background: BG, fontFamily: FONT }}>
      {/* 배경 음악 — 코드로 만든 곡(scripts/music.mjs → public/music.wav, 짧은 판은 music-short.wav). 들어오고 나가는 것은 곡 안에 들어 있다 */}
      <Audio src={staticFile(SHORT ? "music-short.wav" : "music.wav")} />
      {worldOn ? (
        <AbsoluteFill style={{ height: VIEW_H, overflow: "hidden" }}>
          <World cam={cam} hot={hot} frame={frame} litFrame={litFrame} />
          <AbsoluteFill style={{ background: "#000", opacity: dim }} />
          {!isSlide ? (
            <div style={{ position: "absolute", left: 44, top: 36, display: "flex", alignItems: "center", gap: 14, background: "rgba(14,13,12,0.82)", border: `1px solid ${LINE}`, borderRadius: 999, padding: "10px 22px", color: TEXT, fontSize: 26, fontWeight: 600, opacity: interpolate(local, [0, 0.4], [prev && prev.act === s.act && !prevSlide ? 1 : 0, 1], CLAMP) }}>
              <span>{act?.name}</span>
              {where ? <span style={{ color: MUTED, fontWeight: 500 }}>{where} · {s.title}</span> : null}
            </div>
          ) : null}
        </AbsoluteFill>
      ) : null}
      {isSlide && prevSlide && prev?.slide && fadeIn < 1 ? <Slide n={prev.slide} opacity={1} scale={1.02} /> : null}
      {isSlide && s.slide ? <Slide n={s.slide} opacity={fadeIn} scale={interpolate(local, [0, s.sec], [1, 1.02])} /> : null}
      {fadeOut > 0 && prev?.slide ? <Slide n={prev.slide} opacity={fadeOut} scale={interpolate(local, [0, 0.7], [1.02, 1.12], CLAMP)} /> : null}

      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: SUBTITLE.band, background: "#090807", borderTop: `1px solid ${LINE}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: TEXT, fontSize: SUBTITLE.size, fontWeight: 600, letterSpacing: "-0.01em", whiteSpace: "nowrap", opacity: subOpacity }}>{sub?.text}</div>
      </div>
      <div style={{ position: "absolute", left: 0, bottom: 0, height: 4, width: (WIDTH * frame) / (TL[TL.length - 1].end * fps), background: MUTED, opacity: 0.5 }} />
    </AbsoluteFill>
  );
};
