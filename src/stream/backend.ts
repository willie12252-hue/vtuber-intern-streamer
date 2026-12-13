import { BACKEND, cleanText } from './config';

export interface PhoneMsg {
  id: number;
  name: string;
  text: string;
  created_at: string;
}

const enabled = () => !!(BACKEND.url && BACKEND.anonKey);

function headers(): Record<string, string> {
  return {
    apikey: BACKEND.anonKey,
    'Content-Type': 'application/json',
  };
}

export function backendOn(): boolean {
  return enabled();
}

/** New phone messages after `sinceId` (oldest first). Never throws. */
export async function fetchPhoneMessages(sinceId: number): Promise<PhoneMsg[]> {
  if (!enabled()) return [];
  try {
    const q = `room=eq.${encodeURIComponent(BACKEND.room)}&id=gt.${sinceId}&order=id.asc&limit=20&select=id,name,text,created_at`;
    const r = await fetch(`${BACKEND.url}/rest/v1/vt_messages?${q}`, { headers: headers() });
    if (!r.ok) return [];
    const rows = (await r.json()) as PhoneMsg[];
    return rows.filter((m) => cleanText(m.text) && cleanText(m.name || '訪客', 12));
  } catch {
    return [];
  }
}

/** Latest id so a fresh screen does not replay old messages. */
export async function latestPhoneId(): Promise<number> {
  if (!enabled()) return 0;
  try {
    const q = `room=eq.${encodeURIComponent(BACKEND.room)}&order=id.desc&limit=1&select=id`;
    const r = await fetch(`${BACKEND.url}/rest/v1/vt_messages?${q}`, { headers: headers() });
    if (!r.ok) return 0;
    const rows = (await r.json()) as { id: number }[];
    return rows[0]?.id ?? 0;
  } catch {
    return 0;
  }
}

export async function sendPhoneMessage(name: string, text: string): Promise<'ok' | 'blocked' | 'fail'> {
  const t = cleanText(text);
  const n = cleanText(name || '', 12) ?? '';
  if (!t) return 'blocked';
  if (!enabled()) return 'fail';
  try {
    const r = await fetch(`${BACKEND.url}/rest/v1/vt_messages`, {
      method: 'POST',
      headers: { ...headers(), Prefer: 'return=minimal' },
      body: JSON.stringify({ room: BACKEND.room, name: n, text: t }),
    });
    return r.ok ? 'ok' : 'fail';
  } catch {
    return 'fail';
  }
}

export async function sendWish(text: string, lang: string): Promise<'ok' | 'blocked' | 'local'> {
  const t = cleanText(text, 120);
  if (!t) return 'blocked';
  if (enabled()) {
    try {
      const r = await fetch(`${BACKEND.url}/rest/v1/vt_wishes`, {
        method: 'POST',
        headers: { ...headers(), Prefer: 'return=minimal' },
        body: JSON.stringify({ room: BACKEND.room, text: t, lang }),
      });
      if (r.ok) return 'ok';
    } catch {
      /* fall through to local */
    }
  }
  try {
    const list = JSON.parse(localStorage.getItem('vt-wishes') || '[]') as unknown[];
    list.push({ t, lang, at: Date.now() });
    localStorage.setItem('vt-wishes', JSON.stringify(list.slice(-200)));
  } catch {
    /* ignore */
  }
  return 'local';
}

/** Uploads this play's clip; resolves to its id for the download QR, or null. Never throws. */
export async function uploadClip(blob: Blob): Promise<string | null> {
  if (!enabled()) return null;
  try {
    const ext = blob.type.includes('webm') ? 'webm' : 'mp4';
    const r = await fetch(`${BACKEND.url}/functions/v1/vt-clip?op=new&ext=${ext}`, { method: 'POST', headers: { apikey: BACKEND.anonKey } });
    if (!r.ok) return null;
    const { id, uploadUrl } = (await r.json()) as { id: string; uploadUrl: string };
    const up = await fetch(uploadUrl, { method: 'PUT', headers: { 'content-type': ext === 'webm' ? 'video/webm' : 'video/mp4' }, body: blob });
    return up.ok ? id : null;
  } catch {
    return null;
  }
}

export interface ClipLinks {
  video: string;
  download: string;
  expiresAt: string;
}

/** For the phone page: links to a clip, or 'gone' after 24 hours. */
export async function getClip(id: string): Promise<ClipLinks | 'gone' | 'fail'> {
  try {
    const r = await fetch(`${BACKEND.url}/functions/v1/vt-clip?op=get&id=${encodeURIComponent(id)}`, { headers: { apikey: BACKEND.anonKey } });
    if (r.status === 404) return 'gone';
    if (!r.ok) return 'fail';
    return (await r.json()) as ClipLinks;
  } catch {
    return 'fail';
  }
}
