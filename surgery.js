/* surgery.js — 곡을 '마디 조각'의 배열로 다루는 편집 엔진
 * 조각은 합성 마디(synth) 또는 불러온 오디오의 한 마디(audio). 바뀐 마디만 다시 렌더해 이어 붙입니다. */
window.Surgery = (() => {
  const B = window.Band, G = B.GENRES, SR = 44100, MAX = 300, TAIL = 1.45, XF = 0.008;
  const barDur = (p) => 240 / p.bpm, maxBars = (p) => Math.floor((MAX + 0.01) / barDur(p)), dur = (p) => p.bars.length * barDur(p);
  let opId = 1; const nextOp = () => ++opId;
  const prog = (p, genre, sect) => B.progression(genre, sect === "chorus" ? "chorus" : sect === "bridge" ? "bridge" : "verse", p.key, p.mode);
  /** 기본 곡: 직접 쓴 가사 + 규칙 작곡 */
  function sample(lang) {
    const L = { ko: [["새벽 세 시 냉장고가 노래해", "불 꺼진 부엌에 혼자 앉아서", "식은 보리차를 한 모금", "내일의 나에게 편지를 써"], ["괜찮아 천천히 와도 돼", "문은 열어 둘게 언제라도", "길을 잃은 밤이 모여서", "별자리 하나가 되니까"], ["우편함엔 어제가 쌓여 있고", "달력은 아직도 지난달인데", "창틀에 앉은 작은 새가", "아무렇지 않게 노래하네"]],
      en: [["Three a.m. the fridge begins to sing", "Sitting in the kitchen in the dark", "One more sip of tea already cold", "Write a letter to tomorrow's me"], ["It is fine to take your time and come", "I will leave the door unlocked for you", "All the nights that ever lost their way", "Gather up and turn into a star"], ["Yesterday is piling in the box", "And the calendar is still in June", "Little bird is sitting on the sill", "Singing like there's nothing going on"]] }[lang];
    const p = { title: lang === "en" ? "Kitchen, 3 a.m." : "새벽 세 시의 부엌", genre: "folk", key: "G", mode: "major", bpm: 96, voice: "high", lang, bars: [], upload: null };
    const add = (sect, n, energy, lines) => { const ch = prog(p, p.genre, sect), s = B.hash(sect); for (let i = 0; i < n; i++) p.bars.push({ src: "synth", sect, genre: p.genre, chord: ch[i % 4], energy, seed: 11, op: 0, o: p.bars.length, line: lines && i % 2 === 0 ? { text: lines[i / 2], c: B.contour(sect, s + (i / 2 % 2) * 7 + 3) } : null }); };
    add("intro", 4, 0.35); add("verse", 8, 0.5, L[0]); add("chorus", 8, 0.9, L[1]); add("verse", 8, 0.55, L[2]); add("chorus", 8, 0.9, L[1]); add("outro", 4, 0.32); return p;
  }
  /* ---------- 렌더 ---------- */
  function spec(p, i) {
    const b = p.bars[i], prev = p.bars[i - 1], bd = barDur(p);
    if (b.src === "audio") return { a: b.at, up: p.upload?.id, bd, remix: b.remix || null, chord: b.chord, key: p.key, mode: p.mode, bpm: p.bpm, line: linePart(p, i) };
    const s = { genre: b.genre, key: p.key, mode: p.mode, bpm: p.bpm, voice: p.voice, chord: b.chord, energy: b.energy, first: !prev || prev.sect !== b.sect || (prev.op !== b.op && !prev.soft && !b.soft), fill: i < p.bars.length - 1 && p.bars[i + 1].sect !== b.sect, notes: linePart(p, i), only: b.only || null };
    if (!s.notes.length && b.energy > 0) s.riff = B.riff(b.seed + B.hash(b.sect), b.chord, p.key, p.mode, i % 4);
    return s;
  }
  function lineAll(p, i) { const l = p.bars[i]?.line; if (!l?.text) return []; const ch = [p.bars[i].chord, p.bars[i + 1]?.chord || p.bars[i].chord]; return B.lineNotes(l.text, l.c, ch, p.key, p.mode, 5 + B.hash(l.text) % 97); }
  function linePart(p, i) {
    const now = lineAll(p, i).filter((n) => n.step < 16), pv = i > 0 ? p.bars[i - 1] : null;
    const old = pv?.line && !p.bars[i].line && p.bars[i].sect === pv.sect && !p.bars[i].only ? lineAll(p, i - 1).filter((n) => n.step >= 16).map((n) => ({ ...n, step: n.step - 16 })) : [];
    return [...old, ...now];
  }
  const cache = new Map(); let upBuf = null;   // upBuf: 불러온 AudioBuffer(44.1kHz)
  async function renderBar(s) {
    const n = Math.ceil((s.bd || 240 / s.bpm) * SR) + Math.ceil(TAIL * SR), oc = new OfflineAudioContext(1, n, SR), r = Synth.rig(oc, oc.destination, { master: false, irCh: 1 }); let ev;
    if ("a" in s) { ev = s.remix ? B.bar({ genre: s.remix, key: s.key, mode: s.mode, bpm: s.bpm, chord: s.chord, energy: 0.85 }).filter((e) => e.tr === "drums" || e.tr === "bass").map((e) => ({ ...e, vol: (e.vol ?? 1) * 0.75 })) : []; if (s.line.length) ev.push(...B.bar({ genre: "folk", key: s.key, mode: s.mode, bpm: s.bpm, chord: s.chord, energy: 0, notes: s.line }).filter((e) => e.tr === "vocal")); }
    else { ev = B.bar(s); if (s.only) ev = ev.filter((e) => s.only.includes(e.tr)); if (s.energy <= 0) ev = []; }
    if (!ev.length) return null; for (const e of ev) Synth.play(r, e, e.t); return (await oc.startRendering()).getChannelData(0);
  }
  /** 전체 곡 → {L,R}. 캐시에 있는 마디는 그대로 쓰고, 새 마디만 합성합니다. onP(done,total). 여러 마디를 동시에 렌더 */
  async function render(p, onP, alive = () => true) {
    const specs = p.bars.map((_, i) => spec(p, i)), keys = specs.map((s) => JSON.stringify(s)), need = [...new Set(keys)].filter((k) => !cache.has(k)); let done = 0;
    const queue = need.slice(), lanes = Math.max(2, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2)));
    await Promise.all(Array.from({ length: lanes }, async () => { while (queue.length && alive()) { const k = queue.shift(); cache.set(k, await renderBar(JSON.parse(k))); onP?.(++done, need.length); } })); if (!alive()) return null;
    if (cache.size > keys.length + 120) for (const k of cache.keys()) { if (cache.size <= keys.length + 60) break; if (!keys.includes(k)) cache.delete(k); }
    const bd = barDur(p), N = Math.ceil((dur(p) + 1.2) * SR), L = new Float32Array(N), R = new Float32Array(N);
    keys.forEach((k, i) => {
      const o = Math.round(i * bd * SR), s = specs[i], d = cache.get(k);
      if ("a" in s && upBuf) { const x = Math.round(XF * SR), len = Math.round(bd * SR), a = Math.round(s.a * SR), l = upBuf.getChannelData(0), r = upBuf.getChannelData(upBuf.numberOfChannels > 1 ? 1 : 0); for (let j = -x; j < len + x; j++) { const q = o + j, w = a + j; if (q < 0 || q >= N || w < 0 || w >= l.length) continue; const f = j < x ? (j + x) / (2 * x) : j >= len - x ? (len + x - j) / (2 * x) : 1; L[q] += l[w] * f * 0.8; R[q] += r[w] * f * 0.8; } }
      if (d) for (let j = 0, m = Math.min(d.length, N - o); j < m; j++) { L[o + j] += d[j]; R[o + j] += d[j]; }
    });
    return { L, R, sr: SR, made: need.filter((k) => cache.get(k)).length, total: keys.length };
  }
  /** 마디 하나의 파형 요약(BINS칸 최대값). 아직 렌더 안 된 마디는 null */
  const BINS = 96, pk = new Map();
  function peaks(p, i) {
    const s = spec(p, i), k = JSON.stringify(s), hit = pk.get(k); if (hit) return hit; const aud = "a" in s && upBuf, d = cache.get(k); if (!cache.has(k) && !aud) return null;
    const out = new Float32Array(BINS), step = (barDur(p) * SR) / BINS, l = aud && upBuf.getChannelData(0), a0 = aud ? s.a * SR : 0;
    for (let b = 0; b < BINS; b++) { let m = 0, u = 0; for (let j = Math.floor(b * step), z = (b + 1) * step; j < z; j += 3) { if (d) m = Math.max(m, Math.abs(d[j] || 0)); if (l) u = Math.max(u, Math.abs(l[Math.round(a0 + j)] || 0)); } out[b] = m + u * 0.8; }
    if (cache.has(k)) { if (pk.size > 600) pk.clear(); pk.set(k, out); } return out;
  }
  async function master(mix) {
    const oc = new OfflineAudioContext(2, mix.L.length, SR), b = oc.createBuffer(2, mix.L.length, SR), s = oc.createBufferSource(); b.copyToChannel(mix.L, 0); b.copyToChannel(mix.R, 1); s.buffer = b; s.connect(Synth.chain(oc, oc.destination)); s.start(); return oc.startRendering();
  }
  /* ---------- 수술 ---------- */
  const clone = (p) => ({ ...p, bars: p.bars.map((b) => ({ ...b, line: b.line ? { ...b.line } : null })) });
  /** 구간 [a,b) 교체. plan: {genre, energy, chords, instrumental, only, lines:[{text,melody}], silent} */
  function graft(p, a, b, plan, seed) {
    const q = clone(p), op = nextOp(), r = B.rng(seed * 17 + 5), cut = p.bars.slice(a, b), lead = cut.find((x) => x.src === "synth");
    const genre = G[plan.genre] ? plan.genre : lead?.genre || p.genre, sect = cut[0].sect, base = lead ? cut.reduce((s, x) => s + (x.energy || 0.6), 0) / cut.length : 0.7;
    const energy = plan.silent ? 0 : B.clamp(plan.energy ?? base + (plan.delta || 0), 0.2, 1), ch = plan.chords?.length ? plan.chords : null, newCh = genre !== (lead?.genre || p.genre);
    const m = (k) => { const c = B.contour(energy > 0.75 ? "chorus" : "verse", Math.floor(r() * 1e6)); return plan.lines?.[k]?.melody?.length > 2 ? plan.lines[k].melody : c; };
    const cs = [m(0), m(1), m(2), m(3)];
    for (let i = a; i < b; i++) {
      const old = p.bars[i], k = i - a, L = plan.lines, alt = prog(p, genre, energy > 0.75 ? "chorus" : old.sect); let line = null;
      if (!plan.instrumental && !plan.only && !plan.silent) { if (L?.length) line = k % 2 === 0 && L[k / 2] && i + 1 < b ? { text: L[k / 2].text, c: cs[(k / 2) % 4] } : null; else if (old.line) line = { text: old.line.text, c: plan.keepMelody ? old.line.c : cs[Math.floor(k / 2) % 4] }; }
      q.bars[i] = { src: "synth", sect: plan.instrumental ? "inter" : old.sect === "rec" ? "graft" : old.sect, genre, chord: ch ? ch[k % ch.length] : newCh && old.src === "synth" ? alt[k % 4] : old.chord, energy: plan.rise ? B.clamp(0.3 + 0.7 * (k / Math.max(1, b - a - 1)), 0.2, 1) : energy, seed: Math.floor(r() * 1e6), op, o: -1, line, only: plan.only || null };
    }
    return q;
  }
  function restyle(p, a, b, genre) { const q = clone(p), op = nextOp(); for (let i = a; i < b; i++) { const x = q.bars[i]; x.op = op; x.soft = false; if (x.src === "audio") x.remix = genre; else { x.chord = prog(p, genre, x.sect)[(i - a) % 4]; x.genre = genre; } } if (a === 0 && b === p.bars.length) q.genre = genre; return q; }
  function remove(p, a, b) { const q = clone(p); if (b - a >= q.bars.length) return p; q.bars.splice(a, b - a); return q; }
  function duplicate(p, a, b) { const q = clone(p), room = maxBars(p) - p.bars.length, op = nextOp(); q.bars.splice(b, 0, ...clone(p).bars.slice(a, b).slice(0, Math.max(0, room)).map((x) => ({ ...x, op, o: -1 }))); return q; }
  /** 끝을 n마디로 맞춤. 아웃트로가 있으면 그 앞에 넣어(또는 빼서) 엔딩을 지킵니다. */
  function resize(p, n, lines) {
    n = B.clamp(n, 1, maxBars(p)); const q = clone(p), d = n - q.bars.length; if (!d) return p;
    let at = q.bars.length; while (at > 0 && q.bars[at - 1].sect === "outro") at--; if (at === 0) at = q.bars.length;
    if (d < 0) { const k = Math.min(-d, at); q.bars.splice(at - k, k); if (-d > k) q.bars.splice(n); return q; }
    const op = nextOp(), chorus = [], out = []; let e = p.bars.length - 1; while (e >= 0 && p.bars[e].sect !== "chorus") e--; for (let i = e; i >= 0 && p.bars[i].sect === "chorus" && chorus.length < 8; i--) chorus.unshift(p.bars[i]);
    const g = [...p.bars].reverse().find((x) => x.src === "synth")?.genre || p.genre; let k = 0;
    while (out.length < d) {
      const useCh = k % 2 === 1 && chorus.length, sect = useCh ? "chorus" : k % 4 === 0 ? "bridge" : "inter", ch = prog(p, g, sect), L = !useCh ? lines?.[k / 2] : null;
      for (let i = 0; i < 8 && out.length < d; i++) out.push(useCh ? { ...chorus[i % chorus.length], line: chorus[i % chorus.length].line ? { ...chorus[i % chorus.length].line } : null, op, o: -1 } : { src: "synth", sect, genre: g, chord: p.upload ? p.bars[i % p.bars.length].chord : ch[i % 4], energy: sect === "bridge" ? 0.45 : 0.8, seed: 100 + k * 7, op, o: -1, line: L?.[i / 2] && i % 2 === 0 ? { text: L[i / 2], c: B.contour("bridge", 40 + i) } : null }); k++;
    }
    q.bars.splice(at, 0, ...out); return q;
  }
  function setLine(p, i, text) { const q = clone(p), b = q.bars[i]; text = text.trim(); b.line = text ? { text, c: b.line?.c || B.contour(b.sect === "chorus" ? "chorus" : "verse", 60 + i) } : null; const op = nextOp(), n = q.bars[i + 1]; if (!b.op) { b.op = op; b.soft = true; if (n && !n.line && !n.op && n.sect === b.sect) { n.op = op; n.soft = true; } } /* soft: 가사만 바뀐 마디라 이웃 편곡은 그대로 */ return q; }

  /* ---------- 불러온 오디오 분석: BPM · 첫 박 · 조성 · 마디별 코드 ---------- */
  function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } } for (let len = 2; len <= n; len <<= 1) { const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const k = i + j + len / 2, x = re[k] * cr - im[k] * ci, y = re[k] * ci + im[k] * cr; re[k] = re[i + j] - x; im[k] = im[i + j] - y; re[i + j] += x; im[i + j] += y; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } }
  function analyze(buf) {
    const D = 4, sr = buf.sampleRate / D, src = buf.getChannelData(0), n = Math.floor(src.length / D), x = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < D; j++) s += src[i * D + j]; x[i] = s / D; }
    const W = 1024, H = 128, F = Math.max(1, Math.floor((n - W) / H)), on = new Float32Array(F), low = new Float32Array(F); let prev = new Float32Array(W / 2);
    for (let f = 0; f < F; f++) { const re = new Float32Array(W), im = new Float32Array(W); for (let i = 0; i < W; i++) re[i] = x[f * H + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W)); fft(re, im); let s = 0, lo = 0; const mag = new Float32Array(W / 2); for (let i = 1; i < W / 2; i++) { mag[i] = Math.log1p(20 * Math.hypot(re[i], im[i])); const d = mag[i] - prev[i]; if (d > 0) { s += d; if (i < 14) lo += d; } } prev = mag; on[f] = s; low[f] = lo; }
    const fr = sr / H, mean = on.reduce((a, b) => a + b, 0) / F; for (let f = 0; f < F; f++) on[f] = Math.max(0, on[f] - mean);
    const lim = Math.min(F, Math.floor(fr * 90)); let best = { v: -1, bpm: 100, off: 0 };
    const score = (bpm) => { const P = (60 / bpm) * fr; let v = -1, off = 0; for (let o = 0; o < P; o += 1) { let s = 0, c = 0; for (let t = o; t < lim; t += P) { const i = Math.round(t); s += Math.max(on[i] || 0, on[i + 1] || 0); c++; } s /= c; if (s > v) { v = s; off = o; } } return { v: v * Math.exp(-0.5 * Math.pow(Math.log2(bpm / 108) / 0.75, 2)), bpm, off }; };
    for (let b = 65; b <= 170; b += 0.5) { const s = score(b); if (s.v > best.v) best = s; } const c0 = best.bpm; for (let b = c0 - 0.6; b <= c0 + 0.6; b += 0.05) { const s = score(b); if (s.v > best.v) best = s; }
    if (Math.abs(best.bpm - Math.round(best.bpm)) < 0.16) best = { ...score(Math.round(best.bpm)) };
    const P = (60 / best.bpm) * fr; let ph = 0, pv = -1; for (let k = 0; k < 4; k++) { let s = 0; for (let t = best.off + k * P; t < lim; t += 4 * P) s += low[Math.round(t)] || 0; if (s > pv) { pv = s; ph = k; } }
    const off = ((best.off + ph * P) / fr + W / 2 / sr) % (240 / best.bpm);
    return { bpm: +best.bpm.toFixed(2), off, ...harmony(x, sr, 240 / best.bpm, off) };
  }
  function harmony(x, sr, bd, off) {
    const W = 4096, tot = new Float32Array(12), chords = []; const n = Math.ceil((x.length / sr - off) / bd) + (off > 0.05 ? 1 : 0), st = off > 0.05 ? off - bd : off;
    const TR = []; for (let r = 0; r < 12; r++) for (const q of ["", "m"]) TR.push([r, q, [r, (r + (q ? 3 : 4)) % 12, (r + 7) % 12]]); const chromas = [];
    for (let b = 0; b < n; b++) { const c = new Float32Array(12); for (let h = 0; h < 4; h++) { const a = Math.round((st + b * bd + (h * bd) / 4) * sr); if (a < 0 || a + W > x.length) continue; const re = new Float32Array(W), im = new Float32Array(W); for (let i = 0; i < W; i++) re[i] = x[a + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W)); fft(re, im); for (let i = Math.ceil((70 * W) / sr); i < (1400 * W) / sr; i++) c[((Math.round(12 * Math.log2((i * sr) / W / 440)) % 12) + 21) % 12] += Math.hypot(re[i], im[i]) / Math.sqrt(i); } const s = Math.max(1e-6, ...c); for (let i = 0; i < 12; i++) { c[i] /= s; tot[i] += c[i]; } chromas.push(c); }
    const MJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17], cor = (a, b) => { const m = (z) => z.reduce((u, v) => u + v, 0) / 12, ma = m(a), mb = m(b); let s = 0, sa = 0, sb = 0; for (let i = 0; i < 12; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return s / Math.sqrt(sa * sb + 1e-9); };
    let bk = { v: -2 }; for (let r = 0; r < 12; r++) for (const [m, pf] of [["major", MJ], ["minor", MN]]) { const v = cor([...tot], pf.map((_, i) => pf[(i - r + 12) % 12])); if (v > bk.v) bk = { v, key: B.KEYS[r], mode: m }; }
    const sc = B.SCALE[bk.mode].map((s) => (s + B.NOTE[bk.key]) % 12); for (const c of chromas) { let g = null, gv = -1; for (const [r, q, t] of TR) { const v = t.reduce((s, i) => s + c[i], 0) + (t.every((i) => sc.includes(i)) ? 0.35 : 0); if (v > gv) { gv = v; g = B.KEYS[r] + q; } } chords.push(g); }
    return { key: bk.key, mode: bk.mode, chords, st, n };
  }
  /** 분석 결과(사용자가 고친 bpm 포함) → 프로젝트 */
  function fromAudio(buf, name, A, id) {
    upBuf = buf; const bd = 240 / A.bpm, n = Math.min(Math.floor(MAX / bd), A.chords.length);
    return { title: name.replace(/\.[^.]+$/, "").slice(0, 60), genre: "citypop", key: A.key, mode: A.mode, bpm: A.bpm, voice: "high", lang: "ko", upload: { id, name }, bars: Array.from({ length: n }, (_, i) => ({ src: "audio", sect: "rec", at: A.st + i * bd, chord: A.chords[i] || A.key, op: 0, o: i, line: null, genre: "citypop", energy: 0.7, seed: 1 })) };
  }
  return { SR, MAX, barDur, maxBars, dur, sample, render, master, peaks, BINS, graft, restyle, remove, duplicate, resize, setLine, lineAll, analyze, harmony, fromAudio, clone, cache, setUpload: (b) => (upBuf = b) };
})();
