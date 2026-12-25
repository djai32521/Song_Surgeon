/* 송 서전 — 파형을 드래그해 그 구간만 고치는 웹 곡 편집기
 * 서버 없음. 소리는 surgery.js가 마디 단위로 합성/이어 붙이고, Gemini(BYOK)는 '수술 계획' JSON만 만듭니다. 오디오는 전송하지 않습니다. */
(() => {
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], S = Surgery, B = Band, G = B.GENRES;
const API = "https://generativelanguage.googleapis.com/v1beta/models/", MODELS = ["gemini-4-neon", "gemini-4-carbon", "gemini-helium"], Q = new URLSearchParams(location.search), DEMO = Q.has("demo"), NS = "songsurgeon.";
const ls = { get: (k) => { try { return localStorage.getItem(NS + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(NS + k, v); } catch { /* 저장 불가 */ } } };
const st = { lang: Q.get("lang") || ls.get("lang") || "ko", key: ls.get("key") || "", model: ls.get("model") || MODELS[0], sound: true, p: null, hist: [], cur: -1, sel: null, z: 1, x0: 0, buf: null, busy: false, take: null, ext: null, tab: "graft", hover: "" };
if (!I18N[st.lang]) st.lang = "ko";
const T = () => I18N[st.lang], t = (k, v = {}) => String(T()[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? ""), esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mm = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, gn = (g) => G[g][st.lang], wait = (ms) => new Promise((r) => setTimeout(r, ms));
function toast(m) { const e = $("#toast"); e.textContent = m; e.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove("on"), 2800); }
const engine = () => (DEMO ? "demo" : st.key ? "ai" : "rule"), bd = () => S.barDur(st.p), D = () => S.dur(st.p);

/* ---------- 오디오 ---------- */
let AC = null, SRC = null, OUT = null; const perf = Q.get("clock") === "perf", P = { on: false, pos: 0, t0: 0, loop: false };
const clock = () => (perf || !AC ? performance.now() / 1000 : AC.currentTime);
function pos() { if (!P.on) return P.pos; let x = clock() - P.t0; if (P.loop && st.sel) { const a = st.sel.a * bd(), n = (st.sel.b - st.sel.a) * bd(); if (x >= a + n) x = a + ((x - a) % n); } return Math.max(0, x); }
function play(from) {
  if (!st.buf) return; if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); stopSrc(); if (!OUT) { OUT = AC.createGain(); OUT.connect(AC.destination); } OUT.gain.value = st.sound ? 1 : 0;
  let x = from ?? P.pos; if (P.loop && st.sel) { const a = st.sel.a * bd(), b = st.sel.b * bd(); if (x < a || x >= b) x = a; } if (x >= D() - 0.05) x = 0;
  SRC = AC.createBufferSource(); SRC.buffer = st.buf; const g = AC.createGain(); g.gain.setValueAtTime(0, AC.currentTime); g.gain.linearRampToValueAtTime(1, AC.currentTime + 0.01); SRC.connect(g).connect(OUT); SRC.g = g;
  if (P.loop && st.sel) { SRC.loop = true; SRC.loopStart = st.sel.a * bd(); SRC.loopEnd = st.sel.b * bd(); } SRC.start(0, x); P.t0 = clock() - x; P.on = true; drawTop();
}
function stopSrc() { if (!SRC) return; const s = SRC; SRC = null; try { s.g.gain.setTargetAtTime(0, AC.currentTime, 0.008); s.stop(AC.currentTime + 0.05); } catch { /* 이미 끝남 */ } }
function pause() { P.pos = Math.min(pos(), D()); P.on = false; stopSrc(); drawTop(); }
const toggle = () => (P.on ? pause() : play()); function seek(x) { x = B.clamp(x, 0, D() - 0.02); if (P.on) play(x); else P.pos = x; }

/* ---------- 렌더(바뀐 마디만) ---------- */
let job = 0;
async function rebuild() {
  const id = ++job, p = st.p; st.busy = true; $("#busy").hidden = false; $("#busyTxt").textContent = t("busy", { a: 0, b: p.bars.length }); $("#busyBar").style.width = "0"; drawTop();
  try {
    const mix = await S.render(p, (a, b) => { if (id === job) { $("#busyTxt").textContent = t("busy", { a, b }); $("#busyBar").style.width = (a / b) * 100 + "%"; } }, () => id === job); if (!mix || id !== job) return;
    $("#busyTxt").textContent = t("mastering"); const buf = await S.master(mix); if (id !== job) return; const on = P.on, x = pos(); st.buf = buf; const h = st.hist[st.cur]; if (h && h.made === undefined) { h.made = mix.made; h.total = mix.total; drawHist(); } if (on) play(Math.min(x, D() - 0.05));
  } catch (e) { toast(t("err") + e.message); } finally { if (id === job) { st.busy = false; $("#busy").hidden = true; drawTop(); } }
}
function commit(p, label, extra = {}) { st.hist = st.hist.slice(0, st.cur + 1); st.hist.push({ p, label, ...extra }); if (st.hist.length > 50) st.hist.shift(); st.cur = st.hist.length - 1; show(p); }
function show(p) { st.p = p; if (st.sel) { st.sel.b = Math.min(st.sel.b, p.bars.length); if (st.sel.a >= st.sel.b) st.sel = null; } if (!P.on) P.pos = Math.min(P.pos, D() - 0.02); drawAll(); rebuild(); if (!DEMO && !p.upload) ls.set("song", JSON.stringify(p)); }
function go(i) { if (!st.hist[i]) return; st.take = null; st.cur = i; show(st.hist[i].p); }
const need = () => { if (!st.sel) toast(t("noSel")); return st.sel; };

/* ---------- 수술 계획: 규칙 / 데모 / Gemini ---------- */
const GRE = { ballad: /발라드|피아노|ballad|piano/i, citypop: /시티\s*팝|city/i, lofi: /로파이|lo-?fi/i, edm: /edm|댄스|클럽|dance|electronic/i, rock: /록|락|기타|rock|guitar/i, hiphop: /힙합|랩|트랩|hip|trap/i, trot: /트로트|trot/i, folk: /포크|어쿠스틱|통기타|folk|acoustic/i, chip: /8\s*비트|칩튠|chip|8-?bit/i };
function rulePlan(q) {
  const p = {}; let ok = false; const g = Object.keys(GRE).find((k) => GRE[k].test(q)); if (g) { p.genre = g; p.keepMelody = true; ok = true; }
  if (/드럼만|drums? only|only drums?/i.test(q)) { p.only = ["drums"]; ok = true; } else if (/베이스만|bass only/i.test(q)) { p.only = ["bass"]; ok = true; } else if (/간주|보컬\s*(없|빼)|연주만|interlude|instrumental|no vocal/i.test(q)) { p.instrumental = true; ok = true; }
  if (/점점|빌드|서서히|build|gradual|rise/i.test(q)) { p.rise = true; ok = true; } else if (/잔잔|조용|차분|부드|calm|quiet|soft/i.test(q)) { p.delta = -0.35; p.keepMelody = true; ok = true; } else if (/크게|세게|벅차|터뜨|신나|강하|bigger|loud|soar|heav|energ/i.test(q)) { p.delta = 0.4; p.keepMelody = true; ok = true; }
  if (/멜로디|가락|melody/i.test(q)) { p.keepMelody = false; ok = true; } return { plan: p, ok, src: "rule", comment: "" };
}
const s_ = (d, x = {}) => ({ type: "STRING", description: d, ...x }), PLAN = { type: "OBJECT", properties: { comment: s_("one sentence to the user"), genre: s_("genre", { enum: Object.keys(G) }), energy: { type: "NUMBER", description: "0.2~1" }, chords: { type: "ARRAY", items: s_("chord, one per bar") }, instrumental: { type: "BOOLEAN" }, only: s_("keep only one instrument", { enum: ["none", "drums", "bass", "chords", "lead"] }), rise: { type: "BOOLEAN", description: "gradual build" }, lines: { type: "ARRAY", items: { type: "OBJECT", properties: { text: s_("lyric for 2 bars, 7~12 syllables"), melody: { type: "ARRAY", items: { type: "INTEGER" }, description: "8 scale degrees, 0=tonic 7=octave" } }, required: ["text", "melody"] } } }, required: ["comment", "genre", "energy"] };
async function gemini(text, schema) {
  if (!st.key) throw new Error(t("needKey")); const r = await fetch(API + encodeURIComponent(st.model) + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": st.key }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text }] }], generationConfig: { temperature: 0.9, responseMimeType: "application/json", responseSchema: schema } }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || r.statusText); return JSON.parse(j.candidates?.[0]?.content?.parts?.map((x) => x.text || "").join("") || "{}");
}
const sheet = (p, a, b) => p.bars.slice(a, b).map((x, i) => ({ bar: a + i + 1, section: x.sect, chord: x.chord, energy: x.energy, genre: x.genre, lyric: x.line?.text }));
async function makePlan(q, a, b) {
  const p = st.p; if (DEMO) { const d = DEMO_.plans.find((x) => x.re.test(q)); if (d) { await wait(600); const n = Math.floor((b - a) / 2); return { ok: true, src: "demo", comment: d[st.lang], plan: { ...d, lines: d.lines && p.bars.slice(a, b).some((x) => x.line) ? d.lines[p.lang].slice(0, n).map((text, i) => ({ text, melody: d.melody[i % 2] })) : null } }; } return rulePlan(q); }
  if (!st.key) return rulePlan(q);
  const has = p.bars.slice(a, b).some((x) => x.line), j = await gemini(`You are replacing ONE region of a song. Everything outside stays. Song: "${p.title}", key ${p.key} ${p.mode}, ${p.bpm} BPM.\nBars before: ${JSON.stringify(sheet(p, Math.max(0, a - 4), a))}\nREGION (${b - a} bars): ${JSON.stringify(sheet(p, a, b))}\nBars after: ${JSON.stringify(sheet(p, b, Math.min(p.bars.length, b + 4)))}\nRequest: ${q || "a fresh take with a new melody"}\nRules: give exactly ${b - a} chords in the key that lead smoothly into the next bar. ${has ? `Return lines only if the request asks to change the lyrics; then exactly ${Math.floor((b - a) / 2)} original lines in ${p.lang === "ko" ? "Korean" : "English"} that fit the story.` : "The region has no lyrics; return no lines unless asked."} Never quote existing songs. comment in ${st.lang === "ko" ? "Korean" : "English"}.`, PLAN);
  const ch = (j.chords || []).filter((c) => B.parseChord(c)); return { ok: true, src: "ai", comment: String(j.comment || "").slice(0, 240), plan: { genre: j.genre, energy: Number.isFinite(+j.energy) ? +j.energy : undefined, chords: ch, instrumental: !!j.instrumental, rise: !!j.rise, only: Synth.TRACKS.includes(j.only) ? [j.only] : null, lines: j.lines?.length ? j.lines.slice(0, Math.floor((b - a) / 2)).map((l) => ({ text: String(l.text), melody: (l.melody || []).map((d) => B.clamp(Math.round(+d) || 0, -3, 11)).slice(0, 16) })) : null } };
}
const DEMO_ = window.DEMO;
async function graft() {
  const s = need(); if (!s || graft.busy) return; graft.busy = true; $("#graftBtn").disabled = true; const { a, b } = s, base = st.p, q = $("#planIn").value.trim();
  try {
    const r = await makePlan(q, a, b); if (!r.ok && q) toast(t("dunno")); const seed = 1 + Math.floor(Math.random() * 9999), noMel = { ...r.plan, lines: r.plan.lines?.map((l) => ({ text: l.text })) };
    const opts = [base, S.graft(base, a, b, r.plan, seed), S.graft(base, a, b, { ...noMel, keepMelody: false }, seed + 1)]; commit(opts[1], t("h_graft", { x: q || T().planChips[0] })); st.take = { a, b, opts, sel: 1, comment: r.comment, src: r.src }; drawTakes(); seek(Math.max(0, a * bd() - 0.6));
  } catch (e) { toast(t("err") + e.message); } finally { graft.busy = false; $("#graftBtn").disabled = false; }
}
function pickTake(i) { const k = st.take; if (!k) return; k.sel = i; const h = st.hist[st.cur]; h.p = k.opts[i]; delete h.made; const at = k.a * bd(); show(h.p); seek(at); drawTakes(); }
function keepTake() { const k = st.take; st.take = null; if (k.sel === 0) { st.hist.splice(st.cur, 1); st.cur--; go(st.cur); } drawTakes(); drawHist(); }

/* ---------- 그리기 ---------- */
const cv = $("#wave"), c = cv.getContext("2d"), SC = { intro: "#7c8f89", outro: "#7c8f89", verse: "#1f8a7d", chorus: "#12332f", bridge: "#5a6bb0", inter: "#8a6a2f", rec: "#33766c", graft: "#d9482b" }, RUL = 26, LAB = 22, LYR = 28;
const span = () => { const d = Math.max(D(), st.ext ? st.ext * bd() : 0); return (d * 1.055 + 1) / st.z; }, X = (tt) => ((tt - st.x0) / span()) * cv.clientWidth, TT = (x) => st.x0 + (x / cv.clientWidth) * span();
function clampView() { const full = span() * st.z; st.x0 = B.clamp(st.x0, 0, Math.max(0, full - span())); }
function draw() {
  requestAnimationFrame(draw); if (!st.p) return; const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const now = pos(); if (P.on && now >= D()) { P.on = false; P.pos = 0; stopSrc(); drawTop(); } if (P.on && st.z > 1 && !drag) { const x = X(now); if (x > w * 0.85 || x < 0) st.x0 = now - span() * 0.15; } clampView();
  const p = st.p, b = bd(), n = p.bars.length, top = RUL + LAB, bot = h - LYR, mid = (top + bot) / 2, amp = (bot - top) / 2 - 6, F = "'Pretendard','Malgun Gothic',system-ui"; c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = "#f8fcf9"; c.fillRect(0, 0, w, h);
  c.strokeStyle = "#dcebe3"; c.lineWidth = 1; c.beginPath(); for (let x = 0.5; x < w; x += 12) { c.moveTo(x, top); c.lineTo(x, bot); } for (let y = top + 0.5; y < bot; y += 12) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke();
  const sel = st.sel; if (sel) { c.fillStyle = "#d9482b22"; c.fillRect(X(sel.a * b), RUL, X(sel.b * b) - X(sel.a * b), h - RUL); }
  // 시간 눈금
  const stepT = [1, 2, 5, 10, 20, 30, 60].find((s) => (s / span()) * w > 52) || 60; c.font = `600 11.5px ${F}`; c.fillStyle = "#55716b"; for (let s = Math.floor(st.x0 / stepT) * stepT; s < st.x0 + span(); s += stepT) { const x = X(s); c.fillRect(x, RUL - 7, 1, 7); c.fillText(mm(s), x + 4, RUL - 9); }
  const barW = (b / span()) * w, sect0 = []; let ref = 0.35;
  for (let i = 0; i < n; i++) { const pk = S.peaks(p, i); if (pk) for (let j = 0; j < S.BINS; j += 4) if (pk[j] > ref) ref = pk[j]; if (!i || p.bars[i].sect !== p.bars[i - 1].sect || (p.bars[i].o === -1) !== (p.bars[i - 1].o === -1)) sect0.push(i); }
  for (let i = 0; i < n; i++) {
    const x = X(i * b); if (x + barW < 0 || x > w) continue; const bar = p.bars[i], pk = S.peaks(p, i), inS = sel && i >= sel.a && i < sel.b; if (barW > 16 || i % 4 === 0) { c.fillStyle = "#b9cfc5"; c.fillRect(x, top, 1, bot - top); }
    if (!pk) { c.save(); c.beginPath(); c.rect(x, top + 10, barW, bot - top - 20); c.clip(); c.strokeStyle = "#d9482b66"; c.beginPath(); for (let k = -20; k < (bot - top + barW) / 9; k++) { c.moveTo(x + k * 9, bot); c.lineTo(x + k * 9 + (bot - top), top); } c.stroke(); c.restore(); continue; }
    c.fillStyle = inS ? "#d9482b" : bar.op ? "#b0692a" : "#1f8a7d"; const cols = Math.max(1, Math.min(S.BINS, Math.floor(barW / 2.5))), cw = barW / cols, done = now >= (i + 1) * b; c.globalAlpha = done || inS ? 1 : 0.86;
    for (let k = 0; k < cols; k++) { let m = 0; for (let j = Math.floor((k * S.BINS) / cols); j < ((k + 1) * S.BINS) / cols; j++) m = Math.max(m, pk[j]); const y = Math.max(1, Math.pow(m / ref, 0.95) * amp); c.fillRect(x + k * cw, mid - y, Math.max(1, cw - (cw > 2 ? 0.8 : 0)), y * 2); } c.globalAlpha = 1;
  }
  sect0.forEach((i, k) => { const x = X(i * b), x2 = X((sect0[k + 1] ?? n) * b); if (x2 < 0 || x > w) return; const bar = p.bars[i]; c.fillStyle = SC[bar.sect]; c.fillRect(x + 0.5, RUL, x2 - x - 2, LAB - 3); c.fillStyle = "#fff"; c.font = `700 12px ${F}`; c.save(); c.beginPath(); c.rect(x, RUL, x2 - x - 4, LAB); c.clip(); c.fillText(T().sect[bar.sect] + (bar.src === "synth" && bar.genre !== p.genre ? ` · ${gn(bar.genre)}` : bar.remix ? ` + ${gn(bar.remix)}` : ""), Math.max(x, 0) + 6, RUL + 14); c.restore(); });
  // 봉합 자국: 원래 이웃이 아니던 마디가 만나는 곳
  for (let i = 1; i < n; i++) { const u = p.bars[i - 1], v = p.bars[i]; if (u.op === v.op && (v.o === -1 || v.o === u.o + 1)) continue; const x = X(i * b); if (x < -10 || x > w + 10) continue; c.strokeStyle = "#12332f"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, top + 4); c.lineTo(x, bot - 4); for (let y = top + 12; y < bot - 8; y += 15) { c.moveTo(x - 5, y - 2); c.lineTo(x + 5, y + 2); } c.stroke(); }
  // 가사 레인
  c.font = `600 12.5px ${F}`; p.bars.forEach((bar, i) => { if (!bar.line) return; const x = X(i * b), ww = barW * 2; if (x + ww < 0 || x > w) return; const act = now >= i * b && now < (i + 2) * b && (P.on || now > 0); c.fillStyle = act ? "#12332f" : "#e3eee8"; c.fillRect(x + 1, bot + 3, ww - 3, LYR - 6); if (ww > 34) { c.save(); c.beginPath(); c.rect(x, bot, ww - 6, LYR); c.clip(); c.fillStyle = act ? "#fff" : "#12332f"; c.fillText(bar.line.text, x + 6, bot + 18.5); c.restore(); } });
  if (sel) { for (const e of [sel.a, sel.b]) { const x = X(e * b); c.fillStyle = "#d9482b"; c.fillRect(x - 1, RUL, 2, h - RUL); c.beginPath(); c.roundRect(x - 5, mid - 17, 10, 34, 4); c.fill(); c.fillStyle = "#fff"; c.fillRect(x - 1, mid - 8, 2, 16); } }
  // 끝 손잡이
  const ex = X((st.ext ?? n) * b); if (st.ext && st.ext > n) { const x = X(n * b); c.fillStyle = "#1f8a7d1c"; c.fillRect(x, top, ex - x, bot - top); c.strokeStyle = "#1f8a7d"; c.setLineDash([6, 5]); c.strokeRect(x, top + 2, ex - x, bot - top - 4); c.setLineDash([]); } else if (st.ext) { c.fillStyle = "#12332f33"; c.fillRect(ex, top, X(n * b) - ex, bot - top); }
  c.fillStyle = st.hover === "end" || st.ext ? "#d9482b" : "#12332f"; c.beginPath(); c.roundRect(ex, mid - 25, 22, 50, [0, 9, 9, 0]); c.fill(); c.fillStyle = "#fff"; c.font = `700 15px ${F}`; c.textAlign = "center"; c.fillText("⟷", ex + 11, mid + 5); if (st.ext) { c.fillStyle = "#d9482b"; c.font = `800 22px ${F}`; c.textAlign = "right"; c.fillText(mm(st.ext * b), ex - 8, top + 28); } c.textAlign = "left";
  const px = X(now); c.fillStyle = "#12332f"; c.fillRect(px - 1, RUL - 4, 2, h - RUL + 4); c.beginPath(); c.moveTo(px - 7, RUL - 12); c.lineTo(px + 7, RUL - 12); c.lineTo(px, RUL - 2); c.fill();
  $("#tNow").textContent = mm(now) + "." + Math.floor((now % 1) * 10); const li = Math.floor(now / b); if (li !== draw.li) { draw.li = li; $$(".ln").forEach((e) => e.classList.toggle("now", li >= +e.dataset.i && li < +e.dataset.i + 2)); }
}
function drawTop() { if (!st.p) return; const p = st.p; $("#playBtn").textContent = P.on ? "❚❚" : "▶"; $("#playBtn").setAttribute("aria-label", P.on ? "pause" : "play"); $("#playBtn").disabled = !st.buf; $("#wavBtn").disabled = st.busy || !st.buf; $("#titleIn").value = p.title; $("#meta").textContent = `${p.bpm} BPM · ${p.key} ${t(p.mode)} · ${p.bars.length} ${st.lang === "ko" ? "마디" : "bars"}`; $("#tDur").textContent = "/ " + mm(D()); $("#undoBtn").disabled = st.cur <= 0; $("#redoBtn").disabled = st.cur >= st.hist.length - 1; $("#loopBtn").textContent = P.loop ? t("loopOff") : t("loop"); $("#loopBtn").classList.toggle("on", P.loop); }
function drawSel() { const s = st.sel, b = bd(); $("#selT").textContent = s ? t("bars", { a: s.a + 1, b: s.b }) : t("noSel"); $("#selS").textContent = s ? `${mm(s.a * b)}–${mm(s.b * b)} · ${t("secs", { t: ((s.b - s.a) * b).toFixed(1) })}` : ""; for (const i of ["#loopBtn", "#graftBtn", "#delBtn", "#dupBtn", "#silBtn"]) $(i).disabled = !s; $$(".ln").forEach((e) => e.classList.toggle("in", !!s && +e.dataset.i >= s.a && +e.dataset.i < s.b)); const rec = st.p.bars.slice(s?.a ?? 0, s?.b).some((x) => x.src === "audio"); $("#genreNote").textContent = t("genreNote") + (rec ? " " + t("genreRec") : ""); }
function drawLyrics() {
  const L = st.p.bars.map((x, i) => (x.line ? [i, x.line.text] : null)).filter(Boolean); $("#lyrics").innerHTML = (L.length ? "" : `<small>${t("lyrEmpty")}</small>`) + L.map(([i, x]) => `<div class="ln" data-i="${i}"><time>${mm(i * bd())}</time><input value="${esc(x)}" maxlength="60" aria-label="lyric"><button class="btn" data-sg>${t("suggest")}</button></div>`).join("") + `<div class="go"><button class="btn" id="addLn">＋ ${t("addLn")}</button></div>`; drawSel();
}
function drawHist() { $("#hist").innerHTML = st.hist.map((h, i) => `<li class="${i === st.cur ? "cur" : i > st.cur ? "fut" : ""}"><button data-h="${i}">${esc(h.label)}<small>${mm(S.dur(h.p))}${h.made && i ? " · " + t("rendered", { n: h.made, t: h.total }) : ""}</small></button></li>`).reverse().join(""); }
function drawTakes() { const k = st.take, e = $("#takes"); e.hidden = !k; if (!k) return; e.innerHTML = `<div><b>${t("takeT")}</b>${k.comment ? `<br>${esc(k.comment)}` : ""} <small>${t("src_" + k.src)}</small></div><div class="row">${["takeA", "takeB", "takeC"].map((x, i) => `<button class="tk ${i === k.sel ? "on" : ""}" data-k="${i}">${t(x)}</button>`).join("")}<button class="btn cutb" data-keep>${t("keep")}</button></div>`; }
function drawExt() { const r = $("#extR"); r.max = S.maxBars(st.p); r.value = st.ext ?? st.p.bars.length; $("#extT").textContent = mm(+r.value * bd()); }
function drawAll() { drawTop(); drawSel(); drawLyrics(); drawHist(); drawTakes(); drawExt(); }

/* ---------- 파형 조작 ---------- */
let drag = null; const barAt = (x) => B.clamp(Math.floor(TT(x) / bd()), 0, st.p.bars.length - 1);
function hit(x, y) { const n = st.p.bars.length, ex = X(n * bd()); if (x > ex - 4 && x < ex + 30 && y > RUL) return "end"; if (st.sel && y > RUL) { if (Math.abs(x - X(st.sel.a * bd())) < 9) return "a"; if (Math.abs(x - X(st.sel.b * bd())) < 9) return "b"; } return y < RUL ? "rul" : "body"; }
cv.addEventListener("pointerdown", (e) => { const h = hit(e.offsetX, e.offsetY); drag = { h, x: e.offsetX, y: e.offsetY, a: barAt(e.offsetX), n: st.p.bars.length, moved: false, k: ((S.MAX - D()) / Math.max(120, cv.clientWidth * 0.22)), k0: span() / cv.clientWidth }; cv.setPointerCapture(e.pointerId); if (h === "rul") seek(TT(e.offsetX)); });
cv.addEventListener("pointermove", (e) => {
  if (!drag) { const h = hit(e.offsetX, e.offsetY); st.hover = h; cv.style.cursor = h === "end" || h === "a" || h === "b" ? "ew-resize" : h === "rul" ? "pointer" : "crosshair"; return; }
  const x = B.clamp(e.offsetX, 0, cv.clientWidth), dx = e.offsetX - drag.x; if (Math.abs(dx) > 4) drag.moved = true; if (!drag.moved) return;
  if (drag.h === "end") { const nT = drag.n * bd() + dx * (dx > 0 ? drag.k : drag.k0); st.ext = B.clamp(Math.round(nT / bd()), 1, S.maxBars(st.p)); drawExt(); }
  else if (drag.h === "rul") seek(TT(x)); else { if (st.take) { st.take = null; drawTakes(); } const e0 = B.clamp(Math.round(TT(x) / bd()), 0, st.p.bars.length); if (drag.h === "a") st.sel.a = Math.min(e0, st.sel.b - 1); else if (drag.h === "b") st.sel.b = Math.max(e0, st.sel.a + 1); else { const c0 = barAt(x); st.sel = { a: Math.min(drag.a, c0), b: Math.max(drag.a, c0) + 1 }; } drawSel(); }
});
function up(e) { const d = drag; drag = null; if (!d) return; if (d.h === "end") { const n = st.ext; st.ext = null; if (d.moved && n && n !== st.p.bars.length) extend(n); else drawExt(); return; } if (!d.moved && d.h === "body") { const i = barAt(d.x); if (d.y > cv.clientHeight - LYR && (st.p.bars[i].line || st.p.bars[i - 1]?.line)) { tab("lyric"); const k = st.p.bars[i].line ? i : i - 1; $(`.ln[data-i="${k}"] input`)?.focus(); } else seek(TT(d.x)); } if (d.moved && P.loop && P.on) play(); }
cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", () => { drag = null; st.ext = null; });
cv.addEventListener("dblclick", (e) => { const i = barAt(e.offsetX), s = st.p.bars[i].sect; let a = i, b = i + 1; while (a > 0 && st.p.bars[a - 1].sect === s) a--; while (b < st.p.bars.length && st.p.bars[b].sect === s) b++; st.sel = { a, b }; drawSel(); });
cv.addEventListener("wheel", (e) => { if (e.ctrlKey) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.25 : 0.8, e.offsetX); } else if (st.z > 1 && Math.abs(e.deltaX) + (e.shiftKey ? Math.abs(e.deltaY) : 0) > 0) { e.preventDefault(); st.x0 += ((e.deltaX || e.deltaY) / cv.clientWidth) * span(); } }, { passive: false });
function zoom(k, x = cv.clientWidth / 2) { const tt = TT(x); st.z = B.clamp(st.z * k, 1, 12); st.x0 = tt - (x / cv.clientWidth) * span(); clampView(); }
cv.addEventListener("keydown", (e) => { if (!/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); const d = e.key === "ArrowRight" ? 1 : -1, n = st.p.bars.length; st.sel ||= { a: barAt(X(pos())), b: barAt(X(pos())) + 1 }; if (e.shiftKey) st.sel.b = B.clamp(st.sel.b + d, st.sel.a + 1, n); else if (st.sel.a + d >= 0 && st.sel.b + d <= n) { st.sel.a += d; st.sel.b += d; } drawSel(); });

/* ---------- 도구 ---------- */
function extend(n) { const lines = $("#extL").checked && !st.p.upload ? [st.p.lang === st.lang || DEMO_.ext[st.p.lang] ? DEMO_.ext[st.p.lang] : null] : null, q = S.resize(st.p, n, lines); if (q === st.p) return drawExt(); st.take = null; commit(q, t("h_ext", { x: mm(S.dur(q)) })); if (n >= S.maxBars(q)) toast(t("extMax")); }
function setLyric(i, v) { if ((st.p.bars[i].line?.text || "") === v.trim()) return; st.take = null; commit(S.setLine(st.p, i, v), t("h_lyric", { x: v.trim() || "—" })); }
async function suggest(row) {
  const i = +row.dataset.i, cur = st.p.bars[i].line.text; let alts = DEMO && (DEMO_.alts.ko[cur] || DEMO_.alts.en[cur]); if (!alts && DEMO) return toast(t("altKey")); if (!DEMO && !st.key) return toast(t("altKey")); const b = row.querySelector("[data-sg]"); b.disabled = true;
  try { if (alts) await wait(500); else { const j = await gemini(`Rewrite ONE lyric line of the song "${st.p.title}". Full lyrics:\n${st.p.bars.filter((x) => x.line).map((x) => x.line.text).join("\n")}\nLine: ${cur}\nGive 3 original alternatives in the same language with ${B.syllables(cur).length}±1 syllables, each with a different image.`, { type: "OBJECT", properties: { alternatives: { type: "ARRAY", items: { type: "STRING" } } }, required: ["alternatives"] }); alts = (j.alternatives || []).map(String).slice(0, 4); }
    row.querySelector(".alts")?.remove(); if (!alts.length) return toast(t("altNone")); row.insertAdjacentHTML("beforeend", `<div class="alts">${alts.map((x) => `<button>${esc(x)}</button>`).join("")}<small>${t("src_" + engine())}</small></div>`); } catch (e) { toast(t("err") + e.message); } finally { b.disabled = false; }
}
function tab(k) { st.tab = k; $$(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === k)); for (const x of ["graft", "genre", "lyric", "extend", "cut"]) $("#p_" + x).hidden = x !== k; }
$$(".tabs button").forEach((b) => (b.onclick = () => tab(b.dataset.tab)));
$("#playBtn").onclick = toggle; $("#undoBtn").onclick = () => go(st.cur - 1); $("#redoBtn").onclick = () => go(st.cur + 1); $("#zoomIn").onclick = () => zoom(1.6); $("#zoomOut").onclick = () => zoom(0.625);
$("#muteBtn").onclick = () => { st.sound = !st.sound; $("#muteBtn").textContent = st.sound ? "🔊" : "🔇"; if (OUT) OUT.gain.setTargetAtTime(st.sound ? 1 : 0, AC.currentTime, 0.02); };
$("#loopBtn").onclick = () => { P.loop = !P.loop; if (P.loop) play(st.sel.a * bd()); else if (P.on) play(pos()); drawTop(); }; $("#allBtn").onclick = () => { st.sel = { a: 0, b: st.p.bars.length }; drawSel(); };
$("#planChips").onclick = (e) => { if (e.target.tagName === "BUTTON") $("#planIn").value = e.target.textContent; }; $("#graftBtn").onclick = graft; $("#takes").onclick = (e) => { if (e.target.dataset.k) pickTake(+e.target.dataset.k); else if ("keep" in e.target.dataset) keepTake(); };
$("#genres").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const all = $("[name=scope]:checked").value === "all", s = all ? { a: 0, b: st.p.bars.length } : need(); if (!s) return; st.take = null; commit(S.restyle(st.p, s.a, s.b, b.dataset.g), t("h_genre", { x: gn(b.dataset.g) + (all ? "" : ` (${s.a + 1}–${s.b})`) })); };
$("#lyrics").addEventListener("change", (e) => { const r = e.target.closest(".ln"); if (r) setLyric(+r.dataset.i, e.target.value); });
$("#lyrics").addEventListener("click", (e) => { const r = e.target.closest(".ln"); if (e.target.id === "addLn") { const i = st.sel ? st.sel.a : barAt(X(pos())); if (st.p.bars[i].line) return $(`.ln[data-i="${i}"] input`).focus(); const L = document.createElement("div"); L.className = "ln"; L.dataset.i = i; L.innerHTML = `<time>${mm(i * bd())}</time><input maxlength="60" placeholder="${t("lnPh")}">`; e.target.parentNode.before(L); L.querySelector("input").focus(); return; } if (!r) return; if ("sg" in e.target.dataset) suggest(r); else if (e.target.tagName === "TIME") seek(+r.dataset.i * bd()); else if (e.target.closest(".alts") && e.target.tagName === "BUTTON") setLyric(+r.dataset.i, e.target.textContent); });
$("#extR").oninput = (e) => { st.ext = +e.target.value; $("#extT").textContent = mm(st.ext * bd()); }; $("#extBtn").onclick = () => { const n = +$("#extR").value; st.ext = null; extend(n); };
$("#delBtn").onclick = () => { const s = need(); if (!s || s.b - s.a >= st.p.bars.length) return; const q = S.remove(st.p, s.a, s.b); st.sel = null; st.take = null; if (P.on) pause(); P.pos = Math.max(0, s.a * bd() - 1); commit(q, t("h_del")); }; $("#dupBtn").onclick = () => { const s = need(); if (!s) return; if (st.p.bars.length >= S.maxBars(st.p)) return toast(t("extMax")); st.take = null; const n = s.b - s.a; const q = S.duplicate(st.p, s.a, s.b); st.sel = { a: s.b, b: Math.min(q.bars.length, s.b + n) }; commit(q, t("h_dup")); }; $("#silBtn").onclick = () => { const s = need(); if (!s) return; st.take = null; commit(S.graft(st.p, s.a, s.b, { silent: true }, 1), t("h_sil")); };
$("#titleIn").onchange = (e) => { const v = e.target.value.trim(); if (v && v !== st.p.title) commit({ ...st.p, title: v }, t("h_title")); }; $("#hist").onclick = (e) => { const b = e.target.closest("[data-h]"); if (b) go(+b.dataset.h); };
document.addEventListener("keydown", (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $("dialog[open]")) return; if (e.code === "Space" && e.target.tagName !== "BUTTON") { e.preventDefault(); toggle(); } else if (e.key === "Delete" && st.sel) $("#delBtn").click(); else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); go(st.cur + (e.shiftKey ? 1 : -1)); } });
function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(t("saved", { f: name })); }
const fname = () => st.p.title.replace(/[\\/:*?"<>|]/g, "").trim() || "song"; $("#wavBtn").onclick = () => download(Synth.wav(st.buf), fname() + ".wav");
const lrc = () => `[ti:${st.p.title}]\n` + st.p.bars.map((x, i) => { const s = i * bd(); return x.line ? `[${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(2).padStart(5, "0")}]${x.line.text}` : ""; }).filter(Boolean).join("\n"); $("#lrcBtn").onclick = () => download(new Blob([lrc()], { type: "text/plain;charset=utf-8" }), fname() + ".lrc");

/* ---------- 내 오디오 ---------- */
let pend = null, upId = 0;
async function openFile(f) {
  if (!f) return; try { toast(t("analyzing")); await wait(30); const oc = new OfflineAudioContext(2, S.SR, S.SR); let buf = await oc.decodeAudioData(await f.arrayBuffer()); if (buf.duration < 2) throw 0; if (buf.duration > S.MAX) toast(t("tooLong")); const A = S.analyze(buf); pend = { buf, A, name: f.name }; $("#upTxt").textContent = t("upTxt", { f: f.name, d: buf.duration.toFixed(1) }); $("#upBpm").value = A.bpm; $("#upKey").innerHTML = B.KEYS.flatMap((k) => ["major", "minor"].map((m) => `<option value="${k}|${m}" ${k === A.key && m === A.mode ? "selected" : ""}>${k} ${t(m)}</option>`)).join(""); $("#upDlg").showModal(); } catch { toast(t("badFile")); }
}
$("#openBtn").onclick = () => $("#fileIn").click(); $("#fileIn").onchange = (e) => { openFile(e.target.files[0]); e.target.value = ""; }; $("#waveBox").ondragover = (e) => e.preventDefault(); $("#waveBox").ondrop = (e) => { e.preventDefault(); openFile(e.dataTransfer.files[0]); };
$("#upGo").onclick = () => { const { buf, A, name } = pend, bpm = B.clamp(+$("#upBpm").value || A.bpm, 50, 200); let a = A; if (bpm !== A.bpm) { const D4 = 4, x = new Float32Array(Math.floor(buf.length / D4)), s = buf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = s[i * D4]; a = { ...A, bpm, ...S.harmony(x, buf.sampleRate / D4, 240 / bpm, A.off % (240 / bpm)) }; } const [key, mode] = $("#upKey").value.split("|"); if (P.on) pause(); P.pos = 0; P.loop = false; S.cache.clear(); st.hist = []; st.cur = -1; st.sel = null; st.take = null; st.buf = null; st.z = 1; const p = S.fromAudio(buf, name, { ...a, key, mode }, ++upId); p.lang = st.lang; commit(p, t("h_open", { f: name })); };

/* ---------- 언어 · 키 ---------- */
function applyLang() {
  document.documentElement.lang = st.lang; $$("[data-i18n]").forEach((e) => (e.textContent = t(e.dataset.i18n))); $$("[data-i18n-ph]").forEach((e) => (e.placeholder = t(e.dataset.i18nPh))); $("#langBtn").textContent = st.lang === "ko" ? "EN" : "한국어"; $("#planChips").innerHTML = T().planChips.map((x) => `<button type="button">${esc(x)}</button>`).join(""); $("#genres").innerHTML = Object.keys(G).map((k) => `<button data-g="${k}"><i>${G[k].icon}</i>${gn(k)}</button>`).join(""); $("#engineNote").textContent = t("note_" + engine(), { m: st.model }); $("#demoBadge").hidden = !DEMO; $("#modelSel").innerHTML = MODELS.map((m, i) => `<option value="${m}">${m} — ${t("m" + i)}</option>`).join("") + `<option value="custom">${t("custom")}</option>`; if (st.p) drawAll();
}
$("#langBtn").onclick = () => { st.lang = st.lang === "ko" ? "en" : "ko"; ls.set("lang", st.lang); if (st.hist.length === 1 && !st.p.upload) { st.hist = []; st.cur = -1; applyLang(); commit(S.sample(st.lang), t("h_new")); } else applyLang(); };
$("#keyBtn").onclick = () => { $("#keyIn").value = st.key; const u = !MODELS.includes(st.model); $("#modelSel").value = u ? "custom" : st.model; $("#modelCustom").hidden = !u; $("#modelCustom").value = u ? st.model : ""; $("#keyDlg").showModal(); }; $("#modelSel").onchange = (e) => ($("#modelCustom").hidden = e.target.value !== "custom");
$("#keySave").onclick = () => { st.key = $("#keyIn").value.trim(); const m = $("#modelSel").value; st.model = m === "custom" ? $("#modelCustom").value.trim() || MODELS[0] : m; ls.set("key", st.key); ls.set("model", st.model); applyLang(); toast(t("keyOk")); };

const valid = (p) => p && !p.upload && typeof p.title === "string" && B.NOTE[p.key] !== undefined && B.SCALE[p.mode] && p.bpm >= 50 && p.bpm <= 200 && Array.isArray(p.bars) && p.bars.length > 0 && p.bars.length <= 400 && p.bars.every((b) => b.src === "synth" && G[b.genre] && SC[b.sect] && B.parseChord(b.chord) && (!b.line || (typeof b.line.text === "string" && Array.isArray(b.line.c))));
let first = null; if (!DEMO) { try { const s = JSON.parse(ls.get("song") || "null"); if (valid(s)) first = s; } catch { /* 저장본 없음 */ } }
applyLang(); commit(first || S.sample(st.lang), t("h_new")); st.sel = { a: 12, b: 20 }; if (st.sel.b > st.p.bars.length) st.sel = null; drawSel(); draw();
window.__sur = { st, P, seek, toggle, openFile, tab, lrc, extend, X, get dur() { return D(); } };
})();
