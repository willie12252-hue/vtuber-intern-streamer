// Draws the take-home clip: the live screen in its current layout, plus (only with consent) a small camera window.
// Everything is drawn in stage units (1080 x 1920) and scaled to the output size.

export const STAGE_W = 1080;
export const STAGE_H = 1920;

export interface ClipChat {
  user: string;
  text: string;
  avatar: string;
  gift?: boolean;
  troll?: boolean;
  system?: boolean;
  state?: 'pending' | 'done' | 'miss';
  wantIcon?: string;
}

export interface ClipState {
  title: string; // e.g. "VTuber 實習主播"
  liveLabel: string; // "LIVE 直播中"
  viewersLabel: string;
  chatLabel: string;
  giftTag: string;
  youTag: string;
  camTag: string;
  timer: string;
  hurry: boolean;
  viewers: number;
  chat: ClipChat[];
  bubble: string | null;
  name: string;
  incident: string | null;
  pops: { text: string; x: number; y: number; age: number; tone: 'good' | 'bad' | 'gold' }[];
  buttons: { label: string; icon: string; tone: 'smile' | 'wave' | 'reply'; hint: boolean }[];
}

export interface ClipAssets {
  bg: HTMLImageElement | null;
  logo: HTMLImageElement | null;
  char: HTMLCanvasElement;
  charTop: number;
  charH: number;
  cam: HTMLVideoElement | null; // null = no consent, never drawn
}

const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Hiragino Sans","Noto Sans KR",sans-serif';
const AVA = ['#4f8dff', '#ff7eb6', '#f5b82e', '#55c76a', '#9b7cf0', '#3fc7d9'];

function avaColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return AVA[Math.abs(h) % AVA.length];
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}

function font(ctx: CanvasRenderingContext2D, size: number, weight = 900, italic = false) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT}`;
}

/** Wraps text into at most `lines` lines that fit `w`; the last line gets an ellipsis if cut. */
function wrap(ctx: CanvasRenderingContext2D, text: string, w: number, lines: number): string[] {
  const out: string[] = [];
  let cur = '';
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const next = cur + chars[i];
    if (ctx.measureText(next).width > w && cur) {
      out.push(cur);
      cur = chars[i];
      if (out.length === lines) {
        let last = out[lines - 1];
        while (last && ctx.measureText(last + '…').width > w) last = [...last].slice(0, -1).join('');
        out[lines - 1] = last + '…';
        return out;
      }
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

/** The parts that never change during a clip: background, logo, title card. */
export function drawClipBase(ctx: CanvasRenderingContext2D, s: Pick<ClipState, 'title'>, a: Pick<ClipAssets, 'bg' | 'logo'>) {
  if (a.bg?.complete && a.bg.naturalWidth) ctx.drawImage(a.bg, 0, 0, STAGE_W, STAGE_H);
  else {
    ctx.fillStyle = '#eef4ff';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  }
  if (a.logo?.complete && a.logo.naturalWidth) {
    const lw = 500;
    const lh = (lw * a.logo.naturalHeight) / a.logo.naturalWidth;
    ctx.drawImage(a.logo, (STAGE_W - lw) / 2, 14, lw, lh);
  }
  // title card
  const x = 200,
    y = 244,
    w = 680,
    h = 226;
  ctx.save();
  ctx.shadowColor = 'rgba(20,60,200,.28)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  const gr = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  gr.addColorStop(0, '#2f7bff');
  gr.addColorStop(0.45, '#1f55e6');
  gr.addColorStop(1, '#1438b8');
  rr(ctx, x, y, w, h, 30);
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 30);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,.9)';
  ctx.stroke();
  ctx.fillStyle = '#e2f25a';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x + 34 + i * 29, y + 23, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  // mic
  const mx = x + 92,
    my = y + 62;
  ctx.fillStyle = '#fff';
  rr(ctx, mx - 26, my, 52, 84, 26);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(mx, my + 52, 44, 0.05 * Math.PI, 0.95 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mx, my + 96);
  ctx.lineTo(mx, my + 122);
  ctx.moveTo(mx - 24, my + 124);
  ctx.lineTo(mx + 24, my + 124);
  ctx.stroke();
  ctx.fillStyle = '#1f55e6';
  for (let i = 0; i < 3; i++) {
    rr(ctx, mx - 14, my + 22 + i * 14, 28, 6, 3);
    ctx.fill();
  }
  // words
  const rest = s.title.replace(/^VTuber\s*/, '');
  ctx.fillStyle = '#fff';
  font(ctx, 88, 900, true);
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('VTuber', x + 192, y + 106);
  font(ctx, 66, 900);
  const tw = ctx.measureText(rest).width;
  const px = x + 192,
    py = y + 122;
  ctx.save();
  ctx.translate(px + (tw + 60) / 2, py + 42);
  ctx.rotate((-2 * Math.PI) / 180);
  const lg = ctx.createLinearGradient(0, -42, 0, 42);
  lg.addColorStop(0, '#eefb7a');
  lg.addColorStop(1, '#c9ec35');
  rr(ctx, -(tw + 60) / 2, -42, tw + 60, 84, 26);
  ctx.fillStyle = lg;
  ctx.fill();
  ctx.fillStyle = '#0f2a8a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rest, 0, 2);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, stroke: string) {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

export function drawClipFrame(ctx: CanvasRenderingContext2D, base: HTMLCanvasElement, s: ClipState, a: ClipAssets) {
  ctx.drawImage(base, 0, 0, STAGE_W, STAGE_H);
  // character
  if (a.char.width) ctx.drawImage(a.char, 0, a.charTop, STAGE_W, a.charH);

  // status pills
  ctx.textBaseline = 'middle';
  font(ctx, 42);
  const liveW = 64 + ctx.measureText(s.liveLabel).width + 44;
  const lg = ctx.createLinearGradient(0, 500, 0, 574);
  lg.addColorStop(0, '#ff4b5c');
  lg.addColorStop(1, '#e01f3a');
  pill(ctx, 34, 500, liveW, 74, 22, lg, 'rgba(255,255,255,.85)');
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(60, 522);
  ctx.lineTo(86, 537);
  ctx.lineTo(60, 552);
  ctx.closePath();
  ctx.fill();
  ctx.fillText(s.liveLabel, 98, 538);
  pill(ctx, 34, 590, 220, 70, 22, s.hurry ? 'rgba(224,31,58,.88)' : 'rgba(64,82,120,.78)', 'rgba(255,255,255,.55)');
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(80, 625, 17, 0, Math.PI * 2);
  ctx.moveTo(80, 614);
  ctx.lineTo(80, 625);
  ctx.lineTo(89, 631);
  ctx.stroke();
  font(ctx, 44);
  ctx.fillStyle = '#fff';
  ctx.fillText(s.timer, 112, 627);

  // viewers
  font(ctx, 42);
  const vNum = s.viewers.toLocaleString();
  const vw1 = ctx.measureText(vNum).width;
  font(ctx, 34, 800);
  const vw2 = ctx.measureText(s.viewersLabel).width;
  const vW = 24 + 42 + 12 + vw1 + 12 + vw2 + 28;
  const vx = STAGE_W - 24 - vW;
  pill(ctx, vx, 500, vW, 74, 37, 'rgba(30,44,90,.8)', 'rgba(255,255,255,.55)');
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(vx + 45, 537, 21, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2f5e';
  ctx.beginPath();
  ctx.arc(vx + 45, 537, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  font(ctx, 42);
  ctx.fillText(vNum, vx + 78, 539);
  font(ctx, 34, 800);
  ctx.fillText(s.viewersLabel, vx + 90 + vw1, 539);

  // chat panel
  const cx = STAGE_W - 22 - 388,
    cy = 604,
    cw = 388,
    ch = 700;
  const cg = ctx.createLinearGradient(0, cy, 0, cy + ch);
  cg.addColorStop(0, 'rgba(150,185,255,.62)');
  cg.addColorStop(1, 'rgba(190,170,255,.5)');
  pill(ctx, cx, cy, cw, ch, 32, cg, 'rgba(255,255,255,.9)');
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  rr(ctx, cx + 24, cy + 13, 54, 54, 16);
  ctx.fill();
  font(ctx, 30);
  ctx.textAlign = 'center';
  ctx.fillText('💬', cx + 51, cy + 42);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  font(ctx, 36);
  ctx.fillText(s.chatLabel, cx + 92, cy + 42);

  // rows, bottom-up
  ctx.save();
  rr(ctx, cx, cy + 80, cw, ch - 96, 0);
  ctx.clip();
  let y = cy + ch - 16;
  const rows = [...s.chat].reverse();
  for (const c of rows) {
    font(ctx, 29);
    const textW = cw - 28 - 28 - 64 - 14 - (c.state === 'pending' || c.state === 'done' ? 58 : 0);
    const lines = wrap(ctx, c.text, textW, 2);
    const showUser = !!(c.system || c.troll);
    const bodyH = (showUser ? 30 : 0) + lines.length * 38;
    const top = c.gift ? 54 : 14;
    const h = Math.max(64, bodyH) + top + 14;
    y -= h;
    if (y < cy + 40) break;
    const rx = cx + 14,
      rw = cw - 28;
    ctx.save();
    if (c.state === 'pending') {
      ctx.shadowColor = 'rgba(255,200,40,.9)';
      ctx.shadowBlur = 22;
    }
    let bgc: string | CanvasGradient = 'rgba(255,255,255,.92)';
    if (c.gift) {
      const gg = ctx.createLinearGradient(0, y, 0, y + h);
      gg.addColorStop(0, '#fff9dc');
      gg.addColorStop(1, '#ffe89a');
      bgc = gg;
    } else if (c.troll) bgc = '#ffe9ee';
    else if (c.system) bgc = '#eefbf3';
    rr(ctx, rx, y, rw, h, 24);
    ctx.fillStyle = bgc;
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = c.state === 'miss' ? 0.55 : 1;
    if (c.state === 'pending' || c.gift || c.troll) {
      rr(ctx, rx, y, rw, h, 24);
      ctx.lineWidth = c.state === 'pending' ? 5 : 3;
      ctx.strokeStyle = c.state === 'pending' ? '#ffd23c' : c.gift ? '#ffd23c' : '#ff8aa2';
      ctx.stroke();
    }
    if (c.gift) {
      ctx.fillStyle = '#f5b400';
      ctx.beginPath();
      ctx.arc(rx + 34, y + 28, 18, 0, Math.PI * 2);
      ctx.fill();
      font(ctx, 20);
      ctx.textAlign = 'center';
      ctx.fillText('👑', rx + 34, y + 29);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#3a2a00';
      font(ctx, 26);
      ctx.fillText(s.giftTag, rx + 62, y + 29);
    }
    // avatar
    const ax = rx + 14 + 32,
      ay = y + top + Math.max(64, bodyH) / 2;
    ctx.beginPath();
    ctx.arc(ax, ay, 32, 0, Math.PI * 2);
    if (c.system || c.troll) {
      ctx.fillStyle = '#dcebff';
      ctx.fill();
      font(ctx, 34);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(c.avatar, ax, ay + 2);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = avaColor(c.user);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ax, ay - 7, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(ax, ay + 24, 22, 15, 0, Math.PI, 0);
      ctx.fill();
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ax, ay, 32, 0, Math.PI * 2);
    ctx.stroke();
    // text
    let ty = y + top + (Math.max(64, bodyH) - bodyH) / 2;
    const tx = rx + 14 + 64 + 14;
    if (showUser) {
      font(ctx, 22);
      ctx.fillStyle = '#2357e8';
      ctx.fillText(c.user, tx, ty + 14);
      ty += 30;
    }
    font(ctx, 29);
    ctx.fillStyle = '#151d3f';
    lines.forEach((l, i) => ctx.fillText(l, tx, ty + 19 + i * 38));
    if (c.state === 'pending' || c.state === 'done') {
      const wx = rx + rw - 14 - 25;
      ctx.beginPath();
      ctx.arc(wx, ay, 25, 0, Math.PI * 2);
      ctx.fillStyle = c.state === 'done' ? '#dff7e6' : '#fff7d1';
      ctx.fill();
      ctx.strokeStyle = c.state === 'done' ? '#3cc46a' : '#ffd23c';
      ctx.stroke();
      font(ctx, 26);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#19a85b';
      ctx.fillText(c.state === 'done' ? '✓' : c.wantIcon ?? '', wx, ay + 2);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;
    y -= 12;
  }
  ctx.restore();

  // camera window (consent only)
  if (a.cam && a.cam.readyState >= 2 && a.cam.videoWidth) {
    const px = 30,
      py = 1130,
      pw = 270,
      ph = 360;
    const vw = a.cam.videoWidth,
      vh = a.cam.videoHeight;
    const want = pw / ph;
    let sw = vw,
      sh = vh;
    if (vw / vh > want) sw = vh * want;
    else sh = vw / want;
    ctx.save();
    ctx.shadowColor = 'rgba(20,50,150,.35)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    rr(ctx, px, py, pw, ph, 28);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, px, py, pw, ph, 28);
    ctx.clip();
    ctx.translate(px + pw, py);
    ctx.scale(-1, 1);
    ctx.drawImage(a.cam, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, pw, ph);
    ctx.restore();
    rr(ctx, px, py, pw, ph, 28);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    font(ctx, 24);
    const tw = ctx.measureText(s.camTag).width + 30;
    const tg = ctx.createLinearGradient(px + 14, 0, px + 14 + tw, 0);
    tg.addColorStop(0, '#2357e8');
    tg.addColorStop(1, '#3fa6ff');
    pill(ctx, px + 14, py + 14, tw, 40, 20, tg, '#fff');
    ctx.fillStyle = '#fff';
    ctx.fillText(s.camTag, px + 29, py + 35);
  }

  // name tag
  if (s.name) {
    font(ctx, 22);
    const t1 = ctx.measureText(s.youTag).width + 24;
    font(ctx, 34);
    const t2 = ctx.measureText(s.name).width;
    const nw = 34 + t1 + 12 + t2 + 34;
    const nx = (STAGE_W - nw) / 2;
    const ng = ctx.createLinearGradient(nx, 0, nx + nw, 0);
    ng.addColorStop(0, '#2357e8');
    ng.addColorStop(1, '#3fa6ff');
    rr(ctx, nx, 1560, nw, 66, 30);
    ctx.fillStyle = ng;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    rr(ctx, nx + 34, 1578, t1, 30, 14);
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.fill();
    ctx.fillStyle = '#fff';
    font(ctx, 22);
    ctx.fillText(s.youTag, nx + 46, 1594);
    font(ctx, 34);
    ctx.fillText(s.name, nx + 34 + t1 + 12, 1594);
  }

  // speech bubble
  if (s.bubble) {
    font(ctx, 36, 800);
    const lines = wrap(ctx, s.bubble, 500, 3);
    const bw = Math.min(560, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 60);
    const bh = lines.length * 49 + 44;
    rr(ctx, 40, 676, bw, bh, 36);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#8ec0ff';
    ctx.stroke();
    ctx.fillStyle = '#12307f';
    lines.forEach((l, i) => ctx.fillText(l, 70, 676 + 22 + 25 + i * 49));
  }

  // incident banner
  if (s.incident) {
    font(ctx, 48);
    const iw = Math.min(980, ctx.measureText(s.incident).width + 80);
    rr(ctx, (STAGE_W - iw) / 2, 1360, iw, 100, 40);
    ctx.fillStyle = 'rgba(255,255,255,.96)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ff8aa2';
    ctx.stroke();
    ctx.fillStyle = '#e0344b';
    ctx.textAlign = 'center';
    ctx.fillText(s.incident, STAGE_W / 2, 1412);
    ctx.textAlign = 'left';
  }

  // pops
  for (const p of s.pops) {
    font(ctx, p.tone === 'gold' ? 80 : 48);
    ctx.globalAlpha = Math.max(0, 1 - p.age / 1300);
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#fff';
    ctx.strokeText(p.text, p.x, p.y - p.age / 12);
    ctx.fillStyle = p.tone === 'good' ? '#19a85b' : p.tone === 'bad' ? '#e8264b' : '#f5a400';
    ctx.fillText(p.text, p.x, p.y - p.age / 12);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // buttons
  const bw = (STAGE_W - 48 - 40) / 3;
  s.buttons.forEach((b, i) => {
    const bx = 24 + i * (bw + 20),
      by = 1662;
    const cols = b.tone === 'smile' ? ['#5cb2ff', '#1f5fe0'] : b.tone === 'wave' ? ['#8fe07a', '#2fa83a'] : ['#ff6fc8', '#c81f8c'];
    const bg = ctx.createLinearGradient(0, by, 0, by + 150);
    bg.addColorStop(0, cols[0]);
    bg.addColorStop(1, cols[1]);
    ctx.save();
    if (b.hint) {
      ctx.shadowColor = 'rgba(255,220,60,.95)';
      ctx.shadowBlur = 36;
    }
    rr(ctx, bx, by, bw, 150, 75);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.restore();
    rr(ctx, bx, by, bw, 150, 75);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    font(ctx, 48);
    const lw = ctx.measureText(b.label).width;
    font(ctx, 56);
    const iw = ctx.measureText(b.icon).width;
    const sx = bx + (bw - (iw + 12 + lw)) / 2;
    ctx.fillText(b.icon, sx, by + 77);
    font(ctx, 48);
    ctx.fillStyle = '#fff';
    ctx.fillText(b.label, sx + iw + 12, by + 77);
  });
  ctx.textBaseline = 'alphabetic';
}
