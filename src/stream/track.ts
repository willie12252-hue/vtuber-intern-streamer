// AI 產品數據中心 tracker: sends to the shared stats_track RPC (same as his other products).
import { BACKEND } from './config';

const PROJECT = '教博 VTuber 實習主播';
type Ev = 'view' | 'start' | 'complete' | 'duration' | 'click';

function vid(key: string, store: Storage): string {
  let v = store.getItem(key);
  if (!v) {
    v = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/-/g, '');
    store.setItem(key, v);
  }
  return v;
}

function send(event: Ev, extra: { label?: string; value?: number; lang?: string } = {}): void {
  if (!BACKEND.url) return;
  try {
    const body = {
      e: {
        event,
        project: PROJECT,
        page: location.origin + location.pathname,
        visitor: vid('vt-visitor', localStorage),
        session: vid('vt-session', sessionStorage),
        device: matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop',
        lang: extra.lang ?? 'zh',
        label: extra.label,
        value: extra.value,
        ts: new Date().toISOString(),
      },
    };
    void fetch(`${BACKEND.url}/rest/v1/rpc/stats_track`, {
      method: 'POST',
      keepalive: true,
      headers: { apikey: BACKEND.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => undefined);
  } catch {
    /* tracking never breaks the game */
  }
}

let opened = 0;
export function trackView(lang: string): void {
  if (opened) return;
  opened = performance.now();
  send('view', { lang });
  addEventListener('pagehide', () => send('duration', { value: Math.round((performance.now() - opened) / 1000), lang }));
}

export function trackEvent(name: 'start' | 'finish' | 'share' | 'record' | 'wish' | 'clip' | 'consent', data: Record<string, unknown>): void {
  const lang = typeof data.lang === 'string' ? data.lang : 'zh';
  if (name === 'start') send('start', { lang, label: data.cam ? 'camera' : 'buttons' });
  else if (name === 'finish') send('complete', { lang, value: Number(data.peak) || 0, label: 'peak_viewers' });
  else send('click', { lang, label: name });
}
