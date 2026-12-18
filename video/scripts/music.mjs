// 데모 영상 배경 음악 — 밖에서 가져온 음원 없이 코드로 만든다(저작권 걱정 없음).
//   잔잔한 패드 + 일렉트릭 피아노 + 낮은 베이스, F장조 · 65bpm, 7분.
//   같은 시드라 돌릴 때마다 같은 소리가 난다.
// 쓰는 법: npm run music        →  public/music.wav        (7분, public/은 git에 넣지 않는다)
//          npm run music:short  →  public/music-short.wav  (제출용 짧은 영상, 1분 58초)
//          node scripts/music.mjs <초> <파일 이름> — 길이는 scenes.ts TOTAL_SEC와 같아야 한다.
//          짧으면 화음 수를 줄여 길이에 맞추고, 맺는 화음은 그대로 둔다
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, "../public", process.argv[3] || "music.wav");

const TOTAL = Number(process.argv[2]) || 420;
const SR = 48000;
const N = Math.ceil(TOTAL * SR);
const TAU = Math.PI * 2;

// ── 박자 ─────────────────────────────────────────────
const BPM = 65;
const BAR = 240 / BPM; // 4/4 한 마디(초)
const EIGHTH = BAR / 8;
const CHORD = BAR * 2; // 화음 하나 = 두 마디

// ── 난수(시드 고정) ───────────────────────────────────
let seed = 20261219;
const rnd = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a, b) => a + (b - a) * rnd();
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// ── 화음 (F장조) ─────────────────────────────────────
// bass: 베이스 음, pad: 패드 네 음(근음 뺀 자리바꿈), mel: 그 화음 위에서 어울리는 가락 음(펜타토닉 안)
const P = { C: 72, D: 74, F: 77, G: 79, A: 81, C2: 84, D2: 86 };
const CH = {
  F: { bass: 41, pad: [57, 60, 64, 67], mel: [P.C, P.D, P.F, P.G, P.A, P.C2, P.D2] },
  Am: { bass: 45, pad: [55, 60, 64, 67], mel: [P.C, P.D, P.G, P.A, P.C2, P.D2] },
  Dm: { bass: 38, pad: [53, 57, 60, 64], mel: [P.C, P.D, P.F, P.G, P.A, P.C2, P.D2] },
  Bb: { bass: 46, pad: [57, 60, 62, 65], mel: [P.C, P.D, P.F, P.G, P.A, P.C2, P.D2] },
  C: { bass: 48, pad: [52, 55, 57, 62], mel: [P.C, P.D, P.G, P.A, P.C2, P.D2] },
  Gm: { bass: 43, pad: [53, 58, 62, 65], mel: [P.C, P.D, P.F, P.G, P.A, P.C2, P.D2] },
  Csus: { bass: 48, pad: [55, 58, 60, 65], mel: [P.C, P.D, P.F, P.G, P.C2, P.D2] },
};
const PROG = {
  A: ["F", "Am", "Dm", "Bb"],
  B: ["Bb", "C", "Am", "Dm"],
  C: ["Gm", "Csus", "F", "F"],
};
// 묶음 하나 = 화음 넷(약 30초). ep: 피아노 촘촘함, mel: 가락 촘촘함
const BLOCKS = [
  { p: "A", ep: 0.22, mel: 0, bass: false },
  { p: "A", ep: 0.42, mel: 0, bass: true },
  { p: "B", ep: 0.48, mel: 0.3, bass: true },
  { p: "A", ep: 0.5, mel: 0.45, bass: true },
  { p: "C", ep: 0.42, mel: 0.35, bass: true },
  { p: "B", ep: 0.52, mel: 0.45, bass: true },
  { p: "A", ep: 0.52, mel: 0.5, bass: true },
  { p: "C", ep: 0.38, mel: 0.25, bass: true },
  { p: "A", ep: 0.48, mel: 0.45, bass: true },
  { p: "B", ep: 0.52, mel: 0.5, bass: true },
  { p: "A", ep: 0.52, mel: 0.45, bass: true },
  { p: "C", ep: 0.42, mel: 0.35, bass: true },
  { p: "A", ep: 0.38, mel: 0.3, bass: true },
  { p: "C", ep: 0.24, mel: 0.12, bass: true },
];

// ── 버퍼: 마른 소리 + 울림으로 보내는 소리 ──────────────
const L = new Float32Array(N);
const R = new Float32Array(N);
const send = new Float32Array(N);

// 패드용 한 주기 파형(배음 여섯, 위로 갈수록 작게)
const TABLE = 4096;
const wave = new Float32Array(TABLE + 1);
{
  const amp = [1, 0.42, 0.2, 0.1, 0.05, 0.025];
  for (let i = 0; i <= TABLE; i++) {
    let v = 0;
    for (let h = 0; h < amp.length; h++) v += amp[h] * Math.sin((TAU * (h + 1) * i) / TABLE);
    wave[i] = v / 1.6;
  }
}

function pad(midi, t0, dur, gain) {
  const attack = 2.2;
  const release = 3.6;
  const n0 = Math.floor(t0 * SR);
  const len = Math.floor((dur + release) * SR);
  for (const [cents, pan] of [[-6, 0.28], [6, 0.72]]) {
    const inc = (hz(midi) * 2 ** (cents / 1200) * TABLE) / SR;
    let ph = rnd() * TABLE;
    const lfoF = between(0.08, 0.16);
    const lfoP = rnd() * TAU;
    const gl = Math.cos((pan * Math.PI) / 2) * gain;
    const gr = Math.sin((pan * Math.PI) / 2) * gain;
    for (let i = 0; i < len; i++) {
      const n = n0 + i;
      if (n >= N) break;
      const t = i / SR;
      let env = t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1;
      if (t > dur) env *= 0.5 + 0.5 * Math.cos((Math.PI * (t - dur)) / release);
      env *= 1 + 0.1 * Math.sin(TAU * lfoF * t + lfoP);
      const k = ph | 0;
      const v = (wave[k] + (wave[k + 1] - wave[k]) * (ph - k)) * env;
      ph += inc;
      if (ph >= TABLE) ph -= TABLE;
      L[n] += v * gl;
      R[n] += v * gr;
      send[n] += v * gain * 0.55;
    }
  }
}

// 일렉트릭 피아노(FM): 칠 때만 살짝 밝고 곧 둥글어진다
function ep(midi, t0, vel, { pan = 0.5, wet = 0.5, tau = 1.7, bright = 1, hold = 3.2 } = {}) {
  const f = hz(midi);
  const decay = tau * (220 / f) ** 0.25;
  const n0 = Math.floor(t0 * SR);
  const len = Math.floor((hold + 0.5) * SR);
  const w = (TAU * f) / SR;
  const idx0 = 1.0 * bright; // 칠 때의 밝기(세기와 따로)
  const gl = Math.cos((pan * Math.PI) / 2) * vel;
  const gr = Math.sin((pan * Math.PI) / 2) * vel;
  for (let i = 0; i < len; i++) {
    const n = n0 + i;
    if (n >= N) break;
    if (n < 0) continue;
    const t = i / SR;
    let env = Math.exp(-t / decay);
    if (t < 0.006) env *= t / 0.006;
    if (t > hold) env *= 1 - (t - hold) / 0.5;
    const index = idx0 * Math.exp(-t / 0.22) + 0.18;
    const v = Math.sin(w * i + index * Math.sin(w * i)) * env;
    L[n] += v * gl;
    R[n] += v * gr;
    send[n] += v * vel * wet;
  }
}

function bass(midi, t0, dur, gain) {
  const w = (TAU * hz(midi)) / SR;
  const n0 = Math.floor(t0 * SR);
  const release = 1.2;
  const len = Math.floor((dur + release) * SR);
  for (let i = 0; i < len; i++) {
    const n = n0 + i;
    if (n >= N) break;
    const t = i / SR;
    let env = t < 0.12 ? t / 0.12 : 0.55 + 0.45 * Math.exp(-(t - 0.12) / 2.5);
    if (t > dur) env *= 0.5 + 0.5 * Math.cos((Math.PI * (t - dur)) / release);
    // 작은 스피커에서도 들리게 2·3배음을 조금 섞는다
    const v = (Math.sin(w * i) + 0.32 * Math.sin(2 * w * i) + 0.1 * Math.sin(3 * w * i)) * env * gain;
    L[n] += v;
    R[n] += v;
    send[n] += v * 0.08;
  }
}

// ── 곡 쓰기 ──────────────────────────────────────────
// 가락: 묶음마다 짧은 동기(자리 + 오르내림)를 하나 짓고, 앞 두 화음 · 뒤 두 화음에 같은 꼴로 얹는다
function motif(density) {
  const notes = [];
  if (density <= 0) return notes;
  let step = Math.floor(between(2, 5));
  for (let pos = 2; pos < 30; pos += 2) {
    if (pos % 16 === 0) continue; // 화음이 바뀌는 자리는 피아노에 맡긴다
    if (rnd() < density * 0.42) {
      step += [-2, -1, -1, 1, 1, 2][Math.floor(rnd() * 6)];
      notes.push({ pos, step });
    }
  }
  return notes;
}

let melPan = 0.38;
function melody(note, chord, t0, soft) {
  const list = chord.mel;
  const i = Math.max(0, Math.min(list.length - 1, note.step));
  const vel = between(0.3, 0.4) * soft;
  melPan = 1 - melPan;
  ep(list[i], t0, vel, { pan: melPan, wet: 0.9, tau: 2.4, bright: 0.55, hold: 4 });
  // 메아리 두 번(점8분음표), 좌우로 번갈아
  ep(list[i], t0 + EIGHTH * 3, vel * 0.34, { pan: 1 - melPan, wet: 1, tau: 2, bright: 0.35, hold: 3 });
  ep(list[i], t0 + EIGHTH * 6, vel * 0.13, { pan: melPan, wet: 1, tau: 1.8, bright: 0.25, hold: 3 });
}

let at = 0.6; // 첫 소리 앞 숨
// 길이에 들어가는 화음 수 — 7분이면 묶음 전부(56개), 짧으면 첫 묶음(피아노만 드문드문)을 건너뛰고 앞에서부터 쓴 뒤 마지막 묶음으로 맺는다
const ALL = BLOCKS.length * 4;
const fit = Math.max(8, Math.min(ALL, Math.floor((TOTAL - at - 5.8) / CHORD)));
let plan = BLOCKS.map((b) => ({ ...b, names: [...PROG[b.p]] }));
if (fit < ALL) {
  const last = plan[plan.length - 1];
  const body = plan.slice(1, 1 + Math.ceil((fit - 4) / 4));
  let extra = body.length * 4 + 4 - fit;
  if (extra > 0) { last.names.pop(); extra--; } // 맺는 묶음의 겹치는 F 하나
  if (extra > 0) body[body.length - 1].names.splice(-extra);
  plan = [...body, last];
}
plan.forEach((b, bi) => {
  const names = b.names;
  const mot = motif(b.mel);
  names.forEach((name, ci) => {
    const c = CH[name];
    const t0 = at;
    // 패드
    for (const m of c.pad) pad(m, t0, CHORD, 0.05);
    // 베이스
    if (b.bass) bass(c.bass, t0, CHORD - 0.3, 0.065);
    // 피아노: 첫 박은 늘 치고, 나머지는 위아래로 걸어가며 드문드문
    const tones = [...c.pad, c.pad[0] + 12, c.pad[1] + 12];
    let k = 0;
    let dir = 1;
    for (let pos = 0; pos < 16; pos++) {
      const first = pos === 0;
      const chance = b.ep * (pos % 2 === 0 ? 1 : 0.5) * (pos >= 12 ? 0.7 : 1);
      if (!first && rnd() > chance) continue;
      if (!first) {
        k += dir * (rnd() < 0.75 ? 1 : 2);
        if (k >= tones.length - 1) { k = tones.length - 1; dir = -1; }
        if (k <= 0) { k = 0; dir = 1; }
      }
      const vel = first ? 0.3 : between(0.17, 0.27) * (pos % 4 === 0 ? 1.12 : 1);
      ep(tones[k], t0 + pos * EIGHTH + between(-0.008, 0.012), vel, { pan: between(0.36, 0.64), wet: 0.5 });
    }
    // 가락
    const half = ci % 2; // 0 = 동기의 앞 화음, 1 = 뒤 화음
    for (const n of mot) {
      if (Math.floor(n.pos / 16) !== half) continue;
      melody(n, c, t0 + (n.pos % 16) * EIGHTH + between(-0.006, 0.014), bi === plan.length - 1 ? 0.8 : 1);
    }
    at += CHORD;
  });
});
// 맺음: F 화음을 길게, 피아노를 아래에서 위로 한 번 굴린다
{
  const c = CH.F;
  for (const m of c.pad) pad(m, at, 5, 0.05);
  bass(c.bass, at, 4.5, 0.065);
  [...c.pad, c.pad[0] + 12, P.F].forEach((m, i) => ep(m, at + i * 0.16, 0.26 - i * 0.012, { pan: 0.4 + i * 0.04, wet: 0.8, tau: 2.6, hold: 5 }));
}

// ── 울림 (Freeverb 꼴: 빗 여덟 + 올패스 넷, 좌우 길이를 조금 다르게) ─────
function reverb(input, spread) {
  const scale = SR / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((n) => Math.round((n + spread) * scale));
  const alls = [556, 441, 341, 225].map((n) => Math.round((n + spread) * scale));
  const feedback = 0.88;
  const damp = 0.42;
  const pre = Math.round(0.028 * SR);
  const res = new Float32Array(N);
  for (const size of combs) {
    const buf = new Float32Array(size);
    let p = 0;
    let store = 0;
    for (let n = pre; n < N; n++) {
      const y = buf[p];
      store = y * (1 - damp) + store * damp;
      buf[p] = input[n - pre] * 0.03 + store * feedback;
      if (++p === size) p = 0;
      res[n] += y;
    }
  }
  for (const size of alls) {
    const buf = new Float32Array(size);
    let p = 0;
    for (let n = 0; n < N; n++) {
      const b = buf[p];
      const x = res[n];
      res[n] = b - x;
      buf[p] = x + b * 0.5;
      if (++p === size) p = 0;
    }
  }
  return res;
}
const wetL = reverb(send, 0);
const wetR = reverb(send, 23);

// ── 마무리: 섞기 → 낮은 웅웅거림 걷기 · 높은 음 둥글게 → 들어오고 나가기 → 크기 맞추기 ──
const WET = 0.9;
const lowpass = 1 - Math.exp((-TAU * 6500) / SR);
const highpass = Math.exp((-TAU * 28) / SR);
let peak = 0;
for (const [dry, wet] of [[L, wetL], [R, wetR]]) {
  let lp = 0;
  let hpIn = 0;
  let hpOut = 0;
  for (let n = 0; n < N; n++) {
    const x = dry[n] + wet[n] * WET;
    lp += (x - lp) * lowpass;
    hpOut = highpass * (hpOut + lp - hpIn);
    hpIn = lp;
    const t = n / SR;
    let fade = t < 2 ? 0.5 - 0.5 * Math.cos((Math.PI * t) / 2) : 1;
    const left = TOTAL - t;
    if (left < 5) fade *= 0.5 - 0.5 * Math.cos((Math.PI * Math.max(0, left - 0.15)) / 4.85);
    dry[n] = hpOut * fade;
    const a = Math.abs(dry[n]);
    if (a > peak) peak = a;
  }
}
const TARGET_PEAK = 0.7; // -3 dBFS, 전체 약 -18 LUFS
const g = TARGET_PEAK / peak;

// 16비트 WAV로 쓴다(조용한 곳이 거칠어지지 않게 디더를 얹는다)
const data = Buffer.alloc(N * 4);
for (let n = 0; n < N; n++) {
  for (let ch = 0; ch < 2; ch++) {
    const x = (ch ? R : L)[n] * g * 32767 + (rnd() - rnd()) * 0.5;
    data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x))), n * 4 + ch * 2);
  }
}
const head = Buffer.alloc(44);
head.write("RIFF", 0);
head.writeUInt32LE(36 + data.length, 4);
head.write("WAVEfmt ", 8);
head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20);
head.writeUInt16LE(2, 22);
head.writeUInt32LE(SR, 24);
head.writeUInt32LE(SR * 4, 28);
head.writeUInt16LE(4, 32);
head.writeUInt16LE(16, 34);
head.write("data", 36);
head.writeUInt32LE(data.length, 40);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([head, data]));
console.log(`${path.basename(out)} ${TOTAL}초 · ${(data.length / 1e6).toFixed(0)}MB · 곡 끝 ${at.toFixed(1)}초 · 최고 ${(20 * Math.log10(TARGET_PEAK)).toFixed(0)}dBFS`);
