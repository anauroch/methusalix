// Phone OS + Methusalix app, drawn to a single 2D canvas.
// The same canvas is shown flat in the page and used as the 3D screen texture.
// All state is in memory; messages and calls are simulated.

import { sampleCalls, sampleChats, type Chat, type Msg, type Reply } from "./data";

export const CW = 540;
export const CH = 1202;
const SC = 2; // backing-store scale for a sharp texture
const GB = 34; // gesture-bar strip
const KH = 256; // on-screen keyboard height
const ACC = "#5b8cff";

export type PhoneUI = {
  canvas: HTMLCanvasElement;
  tap: (x: number, y: number) => void;
  powerKey: () => void;
  /** Redraws when needed. Returns true if the canvas changed. */
  frame: () => boolean;
  destroy: () => void;
};

type Screen = "lock" | "home" | "set" | "mx" | "thread" | "call";
type Call = { c: Chat; video: boolean; t0: number; mute: boolean; spk: boolean };

export function createPhoneUI(canvas: HTMLCanvasElement, opts: { onPowerPress?: () => void } = {}): PhoneUI {
  canvas.width = CW * SC;
  canvas.height = CH * SC;
  const g = canvas.getContext("2d")!;
  const ac = new AbortController();
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  };
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const S = {
    on: true, screen: "lock" as Screen, tab: "chats", chat: null as Chat | null, draft: "", kbd: false, shift: false,
    airplane: false, wifi: true, call: null as Call | null, toast: "", toastT: 0, dirty: true,
  };
  const chats = sampleChats();
  const calls = sampleCalls();

  /* ---------- helpers ---------- */
  const F = (s: number, w: number | string = 400, mono?: boolean) => `${w} ${s}px ${mono ? '"Geist Mono",ui-monospace,monospace' : "Geist,system-ui,sans-serif"}`;
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const hm = (d: Date) => pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  const fmt = (s: number) => `${(s / 60) | 0}:${pad2(s % 60 | 0)}`;
  let R: { x: number; y: number; w: number; h: number; fn: () => void }[] = [];
  const hit = (x: number, y: number, w: number, h: number, fn: () => void) => R.push({ x, y, w, h, fn });

  function rr(x: number, y: number, w: number, h: number, r: number, keep?: boolean) {
    r = Math.min(r, w / 2, h / 2);
    if (!keep) g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function box(x: number, y: number, w: number, h: number, r: number, c: string) { rr(x, y, w, h, r); g.fillStyle = c; g.fill(); }
  function T(s: string, x: number, y: number, size: number, w: number, c: string, al: CanvasTextAlign = "left", mono?: boolean) {
    g.font = F(size, w, mono); g.fillStyle = c; g.textAlign = al; g.textBaseline = "alphabetic"; g.fillText(s, x, y);
  }
  function ell(s: string, max: number, size: number, w: number) {
    g.font = F(size, w);
    if (g.measureText(s).width <= max) return s;
    while (s.length && g.measureText(s + "…").width > max) s = s.slice(0, -1);
    return s + "…";
  }
  function wrap(s: string, max: number, size: number) {
    g.font = F(size);
    const L: string[] = []; let cur = "";
    for (const wd of s.split(" ")) { const t = cur ? cur + " " + wd : wd; if (g.measureText(t).width > max && cur) { L.push(cur); cur = wd; } else cur = t; }
    if (cur) L.push(cur);
    return L;
  }
  function circ(x: number, y: number, r: number, c: string) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
  function ln(p: number[], c: string, w = 2.4) {
    g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.stroke();
  }
  function sk(c: string, w: number) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.stroke(); }
  function bg(c: string) { g.fillStyle = c; g.fillRect(0, 0, CW, CH); }
  function avatar(c: Chat, x: number, y: number, r: number) { circ(x, y, r, c.col); T(c.ini, x, y + r * 0.3, r * 0.78, 600, "#fff", "center"); }
  function chev(x: number, y: number, c = "#f3f4f6") { ln([x + 7, y - 11, x - 3, y, x + 7, y + 11], c, 3); }
  function handset(x: number, y: number, c = "#f3f4f6") { g.beginPath(); g.arc(x + 9, y - 9, 15, Math.PI * 0.5, Math.PI); sk(c, 6); }
  function camIcon(x: number, y: number, c = "#f3f4f6") { rr(x - 14, y - 8, 19, 16, 4); sk(c, 2.4); ln([x + 5, y - 2, x + 13, y - 7, x + 13, y + 7, x + 5, y + 2], c, 2.4); }
  function toast(m: string) { S.toast = m; S.toastT = performance.now() + 2200; S.dirty = true; }

  function status(c = "#f3f4f6") {
    T(hm(new Date()), 30, 32, 16, 600, c);
    const x = CW - 30;
    rr(x - 28, 20, 26, 13, 4); sk(c, 1.5); box(x - 26, 22, 22 * 0.82, 9, 2, c); box(x - 1.5, 24, 2.5, 5, 1, c);
    if (S.airplane) T("Offline", x - 40, 32, 13, 500, c, "right");
    else { for (let i = 0; i < 4; i++) { g.globalAlpha = i < 3 ? 1 : 0.35; box(x - 64 + i * 6, 32 - (i + 1) * 3.2, 4, (i + 1) * 3.2, 1, c); } g.globalAlpha = 1; }
  }
  function gesture(active = true) {
    box(CW / 2 - 68, CH - 16, 136, 5, 3, "rgba(255,255,255,.55)");
    if (active) hit(0, CH - GB, CW, GB, () => { S.screen = "home"; S.kbd = false; });
  }
  function wall() {
    bg("#0c0e12");
    const gr = g.createRadialGradient(70, CH - 110, 10, 70, CH - 110, 640);
    gr.addColorStop(0, "rgba(70,110,230,.55)"); gr.addColorStop(1, "rgba(70,110,230,0)");
    g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(CW + 40, CH * 0.42, 180 + i * 46, 0, Math.PI * 2); sk("rgba(255,255,255,.07)", 1.2); }
  }

  function appIcon(id: string, cx: number, cy: number, s: number) {
    const x = cx - s / 2, y = cy - s / 2, k = s / 72, c = "#eef0f4";
    const L = (p: number[]) => ln(p.map((v, i) => (i % 2 ? cy + v * k : cx + v * k)), c, 2.6 * k);
    const K = () => sk(c, 2.6 * k);
    if (id === "mx") {
      const gr = g.createLinearGradient(x, y, x + s, y + s); gr.addColorStop(0, "#6f9bff"); gr.addColorStop(1, "#3557d6");
      rr(x, y, s, s, s * 0.3); g.fillStyle = gr; g.fill();
    } else box(x, y, s, s, s * 0.3, "#1d2129");
    switch (id) {
      case "mx": rr(cx - 20 * k, cy - 17 * k, 40 * k, 30 * k, 10 * k); K(); L([-8, 13, -12, 21, -2, 13]); L([-10, 6, -10, -8, 0, 2, 10, -8, 10, 6]); break;
      case "cam": rr(cx - 20 * k, cy - 12 * k, 40 * k, 28 * k, 7 * k); K(); g.beginPath(); g.arc(cx, cy + 2 * k, 8 * k, 0, 7); K(); L([-8, -12, -5, -17, 5, -17, 8, -12]); break;
      case "gal": rr(cx - 20 * k, cy - 16 * k, 40 * k, 32 * k, 6 * k); K(); L([-16, 12, -5, 0, 3, 8, 8, 3, 16, 12]); circ(cx + 9 * k, cy - 7 * k, 3 * k, c); break;
      case "files": L([-20, -12, -6, -12, -2, -7, 20, -7, 20, 16, -20, 16, -20, -12]); break;
      case "web": g.beginPath(); g.arc(cx, cy, 19 * k, 0, 7); K(); g.beginPath(); g.ellipse(cx, cy, 8 * k, 19 * k, 0, 0, 7); K(); L([-19, 0, 19, 0]); break;
      case "map": g.beginPath(); g.arc(cx, cy - 5 * k, 12 * k, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(cx, cy + 19 * k); g.closePath(); K(); g.beginPath(); g.arc(cx, cy - 5 * k, 4 * k, 0, 7); K(); break;
      case "store": L([-16, -6, 16, -6, 13, 18, -13, 18, -16, -6]); g.beginPath(); g.arc(cx, cy - 6 * k, 8 * k, Math.PI, 0); K(); break;
      case "set": g.beginPath(); g.arc(cx, cy, 8 * k, 0, 7); K(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; L([Math.cos(a) * 13, Math.sin(a) * 13, Math.cos(a) * 19, Math.sin(a) * 19]); } break;
    }
  }

  /* ---------- screens ---------- */
  function drawLock() {
    wall(); status(); const d = new Date();
    hit(0, 0, CW, CH, () => { S.screen = "home"; });
    T(hm(d), CW / 2, 290, 116, 200, "#f4f5f7", "center");
    T(d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }), CW / 2, 336, 20, 400, "#aab1bd", "center");
    const n = chats.reduce((a, c) => a + c.unread, 0);
    if (n) {
      box(28, 392, CW - 56, 88, 22, "rgba(255,255,255,.09)"); appIcon("mx", 72, 436, 44);
      T("Methusalix", 108, 428, 15, 600, "#e9ebef");
      T(n + (n > 1 ? " new messages" : " new message") + " · content hidden", 108, 454, 15, 400, "#aab1bd");
      T("now", CW - 48, 428, 13, 400, "#8a919d", "right");
      hit(28, 392, CW - 56, 88, () => openChat(chats.find((c) => c.unread)));
    }
    const fy = CH - 170;
    for (let i = 1; i < 5; i++) { g.beginPath(); g.arc(CW / 2, fy + 10, i * 7, Math.PI * 1.1, Math.PI * 1.9); sk("rgba(255,255,255,.55)", 2); }
    T("Tap to unlock, or touch the power key", CW / 2, fy + 58, 15, 400, "#aab1bd", "center");
  }

  const APPS: [string, string][] = [["mx", "Methusalix"], ["cam", "Camera"], ["gal", "Gallery"], ["files", "Files"], ["web", "Browser"], ["map", "Maps"], ["store", "Store"], ["set", "Settings"]];
  function drawHome() {
    wall(); status(); const d = new Date();
    T(hm(d), 32, 172, 72, 250, "#f4f5f7");
    T(d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }), 34, 206, 18, 400, "#aab1bd");
    T("Methusalix OS · open source · 0 trackers", 34, 234, 14, 400, "#7f8794");
    const cw = (CW - 48) / 4, top = CH - GB - 320;
    APPS.forEach(([id, name], i) => {
      const cx = 24 + cw * (i % 4) + cw / 2, cy = top + Math.floor(i / 4) * 132 + 40;
      appIcon(id, cx, cy, 72); T(name, cx, cy + 62, 14, 500, "#dfe2e7", "center");
      hit(cx - 50, cy - 44, 100, 120, () => {
        if (id === "mx") { S.screen = "mx"; S.tab = "chats"; } else if (id === "set") S.screen = "set"; else toast(name + " is not part of this mockup");
      });
    });
    gesture();
  }

  function drawSet() {
    bg("#0b0c0f"); status(); T("Settings", 64, 94, 26, 650, "#f3f4f6"); chev(30, 85); hit(0, 50, 70, 60, () => { S.screen = "home"; });
    const rows: [string, string, ("airplane" | "wifi")?][] = [
      ["Airplane mode", S.airplane ? "Radios off, messages queue" : "Off", "airplane"],
      ["Wi-Fi", S.wifi ? "Connected · Home" : "Off", "wifi"],
      ["Proprietary services", "Not installed, not emulated"],
      ["App sources", "Open-source repositories only"],
      ["Location", "On-device · open map data"],
      ["Telemetry", "None. There is no collector."],
      ["Battery", "82 % · user-replaceable module"],
      ["Verified boot", "Bootloader relocked with the OS key"],
      ["About phone", "Methusalix OS 1.0 · open hardware"],
    ];
    let y = 120;
    rows.forEach(([t, s, k]) => {
      T(t, 28, y + 30, 17, 500, "#f1f2f4"); T(s, 28, y + 54, 14, 400, "#8f97a3");
      if (k) {
        const on = S[k];
        box(CW - 84, y + 22, 52, 30, 15, on ? ACC : "#3a3f48"); circ(on ? CW - 47 : CW - 69, y + 37, 11, "#fff");
        hit(0, y, CW, 74, () => {
          S[k] = !S[k];
          if (k === "airplane") { if (!S.airplane) flush(); toast(S.airplane ? "Airplane mode on" : "Back online · queue flushing"); }
        });
      }
      g.fillStyle = "#1b1e24"; g.fillRect(28, y + 73, CW - 56, 1); y += 74;
    });
    gesture();
  }

  const queued = () => chats.reduce((a, c) => a + c.msgs.filter((m) => m.st === "queued").length, 0);
  function drawMx() {
    bg("#0b0c0f"); status(); T("Methusalix", 28, 94, 30, 650, "#f3f4f6");
    circ(CW - 46, 84, 20, "#1a1d23"); ln([CW - 46, 76, CW - 46, 92], "#f3f4f6", 2.6); ln([CW - 54, 84, CW - 38, 84], "#f3f4f6", 2.6);
    hit(CW - 76, 58, 60, 52, () => toast("New chat: scan a contact’s identity code"));
    const on = !S.airplane, txt = on ? "Waku relay · 14 peers · end-to-end" : "Offline · " + queued() + " queued";
    g.font = F(13, 500); const w = g.measureText(txt).width + 36;
    box(28, 110, w, 28, 14, "#171a20"); circ(44, 124, 4.5, on ? ACC : "#6b7280"); T(txt, 56, 129, 13, 500, "#c3c8d1");
    const top = 154, bot = CH - GB - 68;
    if (S.tab === "chats")
      chats.forEach((c, i) => {
        const y = top + i * 86, last = [...c.msgs].reverse().find((m) => !m.sys);
        avatar(c, 60, y + 43, 27);
        T(ell(c.name, CW - 240, 18, 600), 102, y + 36, 18, 600, "#f1f2f4");
        T(last ? last.time : "", CW - 28, y + 36, 13, 400, c.unread ? ACC : "#7f8794", "right");
        const pv = c.typing ? "typing…" : last ? (last.me ? "You: " : last.from ? last.from + ": " : "") + last.text : "";
        T(ell(pv, CW - 190, 15, 400), 102, y + 62, 15, 400, c.typing ? ACC : "#99a0ab");
        if (c.unread) { circ(CW - 40, y + 57, 11, ACC); T(String(c.unread), CW - 40, y + 62, 13, 700, "#fff", "center"); }
        hit(0, y, CW, 86, () => openChat(c));
      });
    else if (S.tab === "calls")
      calls.forEach((k, i) => {
        const c = chats[k.c], y = top + i * 80;
        avatar(c, 60, y + 40, 24);
        T(c.name, 100, y + 34, 17, 600, k.dir === "Missed" ? "#ff8a7a" : "#f1f2f4");
        T(`${k.dir} ${k.kind.toLowerCase()}${k.dur ? " · " + k.dur : ""} · ${k.when}`, 100, y + 58, 14, 400, "#99a0ab");
        handset(CW - 56, y + 44); hit(CW - 96, y, 96, 80, () => startCall(c, k.kind === "Video"));
      });
    else meTab(top);
    g.fillStyle = "#0f1115"; g.fillRect(0, bot, CW, CH - bot); g.fillStyle = "#1b1e24"; g.fillRect(0, bot, CW, 1);
    [["chats", "Chats"], ["calls", "Calls"], ["me", "Identity"]].forEach(([id, l], i) => {
      const cx = (CW * (i * 2 + 1)) / 6, a = S.tab === id;
      if (a) box(cx - 54, bot + 14, 108, 36, 18, "#1d2533");
      T(l, cx, bot + 38, 15, a ? 650 : 500, a ? "#9db7ff" : "#8a919d", "center");
      hit(cx - CW / 6, bot, CW / 3, 68, () => { S.tab = id; });
    });
    gesture();
  }

  function meTab(top: number) {
    T("Your identity", 28, top + 30, 20, 650, "#f3f4f6");
    T("No phone number, no email. A keypair made on this phone.", 28, top + 58, 15, 400, "#99a0ab");
    const qs = 200, qx = (CW - qs) / 2, qy = top + 86, n = 25, cs = qs / n;
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    box(qx - 14, qy - 14, qs + 28, qs + 28, 18, "#f4f5f7"); g.fillStyle = "#0b0c0f";
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if ((i < 8 && j < 8) || (i > 16 && j < 8) || (i < 8 && j > 16)) continue;
      if (rnd() < 0.47) g.fillRect(qx + i * cs, qy + j * cs, cs + 0.3, cs + 0.3);
    }
    [[0, 0], [18, 0], [0, 18]].forEach(([a, b]) => {
      g.fillStyle = "#0b0c0f"; g.fillRect(qx + a * cs, qy + b * cs, 7 * cs, 7 * cs);
      g.fillStyle = "#f4f5f7"; g.fillRect(qx + (a + 1) * cs, qy + (b + 1) * cs, 5 * cs, 5 * cs);
      g.fillStyle = "#0b0c0f"; g.fillRect(qx + (a + 2) * cs, qy + (b + 2) * cs, 3 * cs, 3 * cs);
    });
    let y = qy + qs + 54;
    T("Key fingerprint", 28, y, 13, 600, "#8a919d");
    T("04A7 3F91 C2E0 7B5D", 28, y + 28, 18, 500, "#e6e8ec", "left", true);
    T("9A13 E6F2 0C84 D7B1", 28, y + 52, 18, 500, "#e6e8ec", "left", true);
    y += 82;
    [["Transport", "Waku v2 · relay, store, light push"], ["Content topic", "/methusalix/1/chat/proto"], ["Spam control", "RLN rate limit, no proof-of-work"], ["Encryption", "Noise handshake, double ratchet"], ["Relay storage", "30 days, ciphertext only"]].forEach(([a, b]) => {
      g.fillStyle = "#1b1e24"; g.fillRect(28, y, CW - 56, 1);
      T(a, 28, y + 29, 15, 500, "#c3c8d1"); T(b, CW - 28, y + 29, 15, 400, "#8f97a3", "right"); y += 44;
    });
  }

  function openChat(c?: Chat) { if (!c) return; S.chat = c; c.unread = 0; S.screen = "thread"; S.kbd = false; }
  function ticks(x: number, y: number, st?: string) {
    const c = st === "read" ? "#ffffff" : "rgba(255,255,255,.55)";
    if (st === "queued") { g.beginPath(); g.arc(x + 7, y, 5, 0, 7); sk(c, 1.4); ln([x + 7, y - 3, x + 7, y, x + 9, y + 1.5], c, 1.4); return; }
    ln([x, y, x + 3.5, y + 3.5, x + 10, y - 4], c, 1.8);
    if (st !== "sent") ln([x + 6, y + 2.5, x + 7, y + 3.5, x + 14, y - 4], c, 1.8);
  }

  function drawThread() {
    const c = S.chat!; bg("#0b0c0f"); status();
    chev(28, 76); hit(0, 46, 64, 60, () => { S.screen = "mx"; S.kbd = false; });
    avatar(c, 80, 76, 20); T(ell(c.name, 220, 18, 600), 110, 72, 18, 600, "#f3f4f6");
    ln([114, 84, 120, 82, 126, 84, 126, 90, 120, 95, 114, 90, 114, 84], "#8f97a3", 1.6);
    T("Verified key · end-to-end", 132, 95, 13, 400, "#8f97a3");
    handset(CW - 104, 76); hit(CW - 130, 48, 52, 56, () => startCall(c, false));
    camIcon(CW - 46, 76); hit(CW - 76, 48, 62, 56, () => startCall(c, true));
    g.fillStyle = "#1b1e24"; g.fillRect(0, 112, CW, 1);
    const inTop = CH - GB - (S.kbd ? KH : 0) - 66, t = performance.now() / 1000;
    g.save(); g.beginPath(); g.rect(0, 113, CW, inTop - 113); g.clip();
    let y = inTop - 6;
    if (c.typing) {
      y -= 40; box(16, y, 76, 40, 18, "#1c1f26");
      for (let j = 0; j < 3; j++) circ(36 + j * 18, y + 20, 4.5, `rgba(255,255,255,${0.3 + 0.55 * Math.max(0, Math.sin(t * 6 - j))})`);
      y -= 10;
    }
    for (let i = c.msgs.length - 1; i >= 0 && y > 113; i--) {
      const m = c.msgs[i];
      if (m.sys) {
        y -= 30; g.font = F(13, 500); const w = g.measureText(m.sys).width + 28;
        box(CW / 2 - w / 2, y, w, 26, 13, "#15181e"); T(m.sys, CW / 2, y + 18, 13, 500, "#8f97a3", "center"); y -= 12; continue;
      }
      const L = wrap(m.text!, CW * 0.72 - 28, 17); g.font = F(17);
      let tw = Math.max(...L.map((l) => g.measureText(l).width)); g.font = F(12);
      tw = Math.max(tw, g.measureText(m.time!).width + (m.me ? 26 : 0) + 4);
      const fh = m.from ? 20 : 0, h = 12 + fh + L.length * 23 + 24, w = tw + 28;
      y -= h; const x = m.me ? CW - 16 - w : 16;
      box(x, y, w, h, 18, m.me ? "#3557d6" : "#1c1f26");
      if (m.from) T(m.from, x + 14, y + 26, 13, 600, "#9db7ff");
      L.forEach((l, j) => T(l, x + 14, y + 12 + fh + 17 + j * 23, 17, 400, "#f4f5f7"));
      const my = y + h - 10;
      T(m.time!, x + w - (m.me ? 36 : 14), my, 12, 400, m.me ? "rgba(255,255,255,.72)" : "#8a919d", "right");
      if (m.me) ticks(x + w - 30, my - 4, m.st);
      y -= 8;
    }
    g.restore();
    box(16, inTop + 10, CW - 88, 46, 23, "#1a1d23"); g.font = F(17);
    const blink = S.kbd && ((Date.now() / 500) | 0) % 2 === 0;
    if (S.draft) {
      let s = S.draft; while (g.measureText(s).width > CW - 140) s = s.slice(1);
      T(s, 36, inTop + 40, 17, 400, "#f4f5f7"); if (blink) box(38 + g.measureText(s).width, inTop + 22, 2, 22, 1, ACC);
    } else {
      T(S.airplane ? "Message (will queue)" : "Message", 36, inTop + 40, 17, 400, "#6f7682"); if (blink) box(34, inTop + 22, 2, 22, 1, ACC);
    }
    hit(16, inTop + 10, CW - 88, 46, () => { S.kbd = true; });
    circ(CW - 40, inTop + 33, 23, S.draft.trim() ? ACC : "#2a2e36");
    ln([CW - 40, inTop + 43, CW - 40, inTop + 23], "#fff", 2.6); ln([CW - 48, inTop + 31, CW - 40, inTop + 23, CW - 32, inTop + 31], "#fff", 2.6);
    hit(CW - 68, inTop + 4, 60, 60, send);
    if (S.kbd) keyboard(CH - GB - KH);
    gesture();
  }

  function keyboard(y0: number) {
    g.fillStyle = "#121419"; g.fillRect(0, y0, CW, KH + GB);
    const kw = (CW - 12) / 10, kh = 50;
    const key = (k: string, x: number, w: number, yk: number, lab: string, dark?: boolean) => {
      box(x + 3, yk, w - 6, kh, 8, dark ? "#2b2f38" : "#3b404b");
      T(lab, x + w / 2, yk + 33, lab.length > 1 ? 15 : 22, 500, "#eef0f4", "center");
      hit(x, yk - 4, w, kh + 8, () => press(k));
    };
    const cap = (k: string) => (S.shift ? k.toUpperCase() : k);
    ["qwertyuiop", "asdfghjkl"].forEach((row, ri) => [...row].forEach((k, ki) => key(k, 6 + (ri ? kw / 2 : 0) + ki * kw, kw, y0 + 10 + ri * 58, cap(k))));
    const y3 = y0 + 126;
    key("⇧", 6, kw * 1.5, y3, "⇧", !S.shift);
    [..."zxcvbnm"].forEach((k, ki) => key(k, 6 + kw * 1.5 + ki * kw, kw, y3, cap(k)));
    key("⌫", 6 + kw * 8.5, kw * 1.5, y3, "⌫", true);
    const y4 = y0 + 184;
    key("hide", 6, kw * 1.5, y4, "hide", true); key(" ", 6 + kw * 1.5, kw * 7, y4, "space"); key("send", 6 + kw * 8.5, kw * 1.5, y4, "send", true);
  }
  function press(k: string) {
    if (k === "⇧") S.shift = !S.shift;
    else if (k === "⌫") S.draft = S.draft.slice(0, -1);
    else if (k === "hide") S.kbd = false;
    else if (k === "send") send();
    else { S.draft += S.shift ? k.toUpperCase() : k; S.shift = false; }
  }

  /* ---------- simulated messaging ---------- */
  function send() {
    const c = S.chat, t = S.draft.trim();
    if (!c || !t) return;
    const m: Msg = { me: true, text: t, time: hm(new Date()), st: S.airplane ? "queued" : "sent" };
    c.msgs.push(m); S.draft = ""; S.dirty = true;
    if (!S.airplane) deliver(c, m);
  }
  function deliver(c: Chat, m: Msg) {
    m.st = "sent";
    later(() => { m.st = "delivered"; S.dirty = true; }, 700);
    later(() => { m.st = "read"; S.dirty = true; reply(c); }, 1700);
  }
  function reply(c: Chat) {
    if (!c.rep.length || c.busy) return;
    c.busy = true;
    const r: Reply = c.rep[(c.ri || 0) % c.rep.length]; c.ri = (c.ri || 0) + 1;
    const txt = typeof r === "string" ? r : r.text, from = typeof r === "string" ? undefined : r.from;
    later(() => { c.typing = true; S.dirty = true; }, 400);
    later(() => {
      c.typing = false; c.busy = false;
      c.msgs.push({ me: false, text: txt, from, time: hm(new Date()) });
      if (!(S.on && S.screen === "thread" && S.chat === c)) { c.unread++; toast(c.name.split(" ")[0] + ": new message"); }
      S.dirty = true;
    }, 1500 + txt.length * 28);
  }
  function flush() {
    let d = 0;
    chats.forEach((c) => c.msgs.forEach((m) => { if (m.st === "queued") { later(() => deliver(c, m), d); d += 350; } }));
  }

  /* ---------- simulated calls ---------- */
  function startCall(c: Chat, video: boolean) { S.call = { c, video, t0: performance.now(), mute: false, spk: false }; S.screen = "call"; S.kbd = false; }
  function endCall() {
    const k = S.call!, t = (performance.now() - k.t0) / 1000, live = !S.airplane && t > 3, dur = live ? fmt(t - 3) : "";
    k.c.msgs.push({ sys: `${k.video ? "Video" : "Voice"} call · ${dur || "not connected"}` });
    calls.unshift({ c: chats.indexOf(k.c), kind: k.video ? "Video" : "Voice", dir: "Outgoing", dur, when: "Today" });
    S.call = null; S.chat = k.c; S.screen = "thread";
  }
  function drawCall() {
    const k = S.call!, c = k.c, t = (performance.now() - k.t0) / 1000;
    const st = S.airplane ? "off" : t < 1.4 ? "keys" : t < 3 ? "ring" : "live";
    if (k.video && st === "live") {
      bg("#10131a");
      [c.col, "#d9a66b", "#2f6d6a"].forEach((col, i) => {
        const bx = CW / 2 + Math.sin(t * 0.5 + i * 2.1) * 140, by = CH * 0.45 + Math.cos(t * 0.4 + i * 1.7) * 220;
        const gr = g.createRadialGradient(bx, by, 0, bx, by, 340); gr.addColorStop(0, col + "aa"); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
      });
      g.fillStyle = "rgba(8,10,14,.5)"; g.beginPath(); g.arc(CW / 2, CH * 0.4, 92, 0, 7); g.fill();
      g.beginPath(); g.ellipse(CW / 2, CH * 0.4 + 300, 210, 170, 0, Math.PI, 0); g.fill();
      box(CW - 150, 112, 122, 176, 18, "#262c38");
      g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.arc(CW - 89, 180, 26, 0, 7); g.fill();
      g.beginPath(); g.ellipse(CW - 89, 262, 50, 40, 0, Math.PI, 0); g.fill(); T("You", CW - 138, 278, 13, 500, "#fff");
      status("#fff"); T(c.name, 28, 96, 22, 650, "#fff"); T(fmt(t - 3) + " · end-to-end · media P2P", 28, 122, 14, 400, "rgba(255,255,255,.8)");
    } else {
      bg("#0b0c0f");
      const gr = g.createRadialGradient(CW / 2, 380, 20, CW / 2, 380, 520); gr.addColorStop(0, c.col + "55"); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.fillRect(0, 0, CW, CH); status();
      if (st !== "off" && !RM) for (let i = 0; i < 3; i++) {
        const r = 72 + ((t * 36 + i * 32) % 96);
        g.beginPath(); g.arc(CW / 2, 380, r, 0, 7); g.globalAlpha = 1 - (r - 72) / 96; sk(c.col, 2); g.globalAlpha = 1;
      }
      avatar(c, CW / 2, 380, 70); T(c.name, CW / 2, 512, 30, 650, "#f3f4f6", "center");
      const line = { off: "No network. Calls need a live link.", keys: "Exchanging keys over Waku…", ring: k.video ? "Ringing · video" : "Ringing…", live: fmt(t - 3) }[st];
      T(line, CW / 2, 548, 17, 400, "#c3c8d1", "center");
      T("Signalling over Waku · media peer-to-peer (SRTP)", CW / 2, 584, 13, 400, "#7f8794", "center");
    }
    const by = CH - GB - 140;
    const B: [string, string, boolean][] = [["mute", k.mute ? "Unmute" : "Mute", k.mute], ["spk", "Speaker", k.spk], ["cam", k.video ? "Camera off" : "Video", false], ["end", "End", false]];
    B.forEach(([id, l, a], i) => {
      const cx = (CW * (i + 1)) / 5, ic = a ? "#0b0c0f" : "#fff";
      circ(cx, by, 32, id === "end" ? "#e5484d" : a ? "#f3f4f6" : "rgba(255,255,255,.14)");
      if (id === "mute") {
        rr(cx - 6, by - 15, 12, 20, 6); sk(ic, 2.4); g.beginPath(); g.arc(cx, by - 3, 11, 0, Math.PI); sk(ic, 2.4); ln([cx, by + 8, cx, by + 14], ic);
        if (a) ln([cx - 13, by - 15, cx + 13, by + 13], ic);
      } else if (id === "spk") {
        ln([cx - 14, by - 5, cx - 8, by - 5, cx - 1, by - 12, cx - 1, by + 12, cx - 8, by + 5, cx - 14, by + 5, cx - 14, by - 5], ic, 2.2);
        g.beginPath(); g.arc(cx + 2, by, 8, -0.9, 0.9); sk(ic, 2.2); g.beginPath(); g.arc(cx + 2, by, 14, -0.9, 0.9); sk(ic, 2.2);
      } else if (id === "cam") camIcon(cx - 1, by, ic);
      else ln([cx - 14, by + 4, cx - 10, by - 3, cx + 10, by - 3, cx + 14, by + 4], "#fff", 5);
      T(l, cx, by + 56, 13, 500, "#dfe2e7", "center");
      hit(cx - 40, by - 40, 80, 100, () => {
        if (id === "end") endCall(); else if (id === "mute") k.mute = !k.mute; else if (id === "spk") k.spk = !k.spk; else k.video = !k.video;
      });
    });
    gesture(false);
  }

  /* ---------- frame + input ---------- */
  const SCREENS: Record<Screen, () => void> = { lock: drawLock, home: drawHome, set: drawSet, mx: drawMx, thread: drawThread, call: drawCall };
  function draw() {
    R = []; g.setTransform(SC, 0, 0, SC, 0, 0); g.globalAlpha = 1;
    if (!S.on) { bg("#000"); return; }
    SCREENS[S.screen]();
    if (S.toast && performance.now() < S.toastT) {
      g.font = F(15, 500); const w = g.measureText(S.toast).width + 40;
      box(CW / 2 - w / 2, CH - GB - 170, w, 44, 22, "rgba(42,46,54,.97)"); T(S.toast, CW / 2, CH - GB - 142, 15, 500, "#f1f2f4", "center");
    } else S.toast = "";
    circ(CW / 2, 26, 10.5, "#000"); // punch-hole camera
    g.beginPath(); g.rect(0, 0, CW, CH); rr(0, 0, CW, CH, 46, true); g.fillStyle = "#000"; g.fill("evenodd"); // display corners
  }

  function tap(x: number, y: number) {
    if (!S.on) return;
    for (let i = R.length - 1; i >= 0; i--) {
      const r = R[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { r.fn(); S.dirty = true; return; }
    }
  }
  function powerKey() {
    if (S.on) { S.on = false; S.kbd = false; } else { S.on = true; S.screen = S.call ? "call" : "lock"; }
    S.dirty = true; opts.onPowerPress?.();
  }

  canvas.addEventListener("click", (e) => {
    const r = canvas.getBoundingClientRect();
    tap(((e.clientX - r.left) / r.width) * CW, ((e.clientY - r.top) / r.height) * CH);
  }, { signal: ac.signal });
  document.addEventListener("keydown", (e) => {
    if (!S.on || S.screen !== "thread" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return;
    if (e.key === "Enter") send(); else if (e.key === "Backspace") S.draft = S.draft.slice(0, -1); else if (e.key.length === 1) S.draft += e.key; else return;
    e.preventDefault(); S.dirty = true;
  }, { signal: ac.signal });
  const tick = window.setInterval(() => { S.dirty = true; }, 500);
  document.fonts?.ready.then(() => { S.dirty = true; });
  Promise.all([document.fonts?.load("200 100px Geist"), document.fonts?.load("600 16px Geist"), document.fonts?.load('500 16px "Geist Mono"')])
    .catch(() => undefined).then(() => { S.dirty = true; });

  return {
    canvas, tap, powerKey,
    frame() {
      const anim = S.on && (S.screen === "call" || (S.screen === "thread" && S.chat?.typing) || !!S.toast);
      if (!S.dirty && !anim) return false;
      draw(); S.dirty = false; return true;
    },
    destroy() { ac.abort(); clearInterval(tick); timers.forEach((id) => clearTimeout(id)); timers.clear(); },
  };
}
