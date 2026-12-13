// Small WebAudio sound effects. Every note starts and ends on a ramp from/to silence, so no clicks.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function unlockAudio(): void {
  ac();
}

function note(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.6): void {
  const c = ac();
  if (!c || !master) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  g.gain.linearRampToValueAtTime(0, t0 + dur + 0.02);
  o.connect(g);
  g.connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

export const sfx = {
  tap: () => note(660, 0, 0.09, 'triangle', 0.35),
  good: () => {
    note(784, 0, 0.12, 'triangle');
    note(1175, 0.08, 0.18, 'triangle');
  },
  miss: () => note(220, 0, 0.18, 'sine', 0.45),
  gift: () => [1047, 1319, 1568, 2093].forEach((f, i) => note(f, i * 0.07, 0.22, 'sine', 0.4)),
  tick: () => note(880, 0, 0.1, 'square', 0.18),
  go: () => {
    note(523, 0, 0.16, 'triangle');
    note(659, 0.1, 0.16, 'triangle');
    note(784, 0.2, 0.3, 'triangle');
  },
  alert: () => {
    note(988, 0, 0.12, 'square', 0.2);
    note(740, 0.15, 0.16, 'square', 0.2);
  },
  end: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.12, 0.35, 'triangle', 0.45)),
  blip: () => note(1320, 0, 0.05, 'sine', 0.18),
};

let recDest: MediaStreamAudioDestinationNode | null = null;
/** The sound effects as a stream, so the take-home clip carries them too. */
export function sfxStream(): MediaStream | null {
  const c = ac();
  if (!c || !master || typeof c.createMediaStreamDestination !== 'function') return null;
  if (!recDest) {
    recDest = c.createMediaStreamDestination();
    master.connect(recDest);
  }
  return recDest.stream;
}

// ---------- background music ----------
// Played through the same WebAudio graph as the sound effects, so the red-dot recording and the
// take-home clip both carry it. Intro plays once, then the main 32 bars loop (loop points sit on
// bar lines and the file's last 40 ms is pre-blended into the loop start, so the seam is silent).
const BGM_URL = '/stream/bgm.mp3';
const BGM_LOOP: [number, number] = [14.953673, 75.4261];
const BGM_LEVEL = 0.9;
let bgmBuf: Promise<AudioBuffer | null> | null = null;
let bgmSrc: AudioBufferSourceNode | null = null;
let bgmGain: GainNode | null = null;

function loadBgm(c: AudioContext): Promise<AudioBuffer | null> {
  if (!bgmBuf) {
    bgmBuf = fetch(BGM_URL)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then(
        (ab) =>
          new Promise<AudioBuffer>((res, rej) => {
            // callback form: older Safari has no promise-returning decodeAudioData
            const p = c.decodeAudioData(ab, res, rej) as unknown as Promise<AudioBuffer> | undefined;
            if (p && typeof p.then === 'function') p.then(res, rej);
          }),
      )
      .catch(() => {
        bgmBuf = null;
        return null;
      });
  }
  return bgmBuf;
}

export const bgm = {
  /** Start the music (call from a tap so the audio is unlocked). Safe to call again. */
  async start(): Promise<void> {
    const c = ac();
    if (!c || !master || bgmSrc) return;
    const buf = await loadBgm(c);
    if (!buf || bgmSrc) return;
    if (!bgmGain) {
      bgmGain = c.createGain();
      bgmGain.connect(master);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = BGM_LOOP[0];
    src.loopEnd = Math.min(BGM_LOOP[1], buf.duration);
    src.connect(bgmGain);
    const t = c.currentTime;
    bgmGain.gain.cancelScheduledValues(t);
    bgmGain.gain.setValueAtTime(0, t);
    bgmGain.gain.linearRampToValueAtTime(BGM_LEVEL, t + 0.8);
    src.start(t);
    bgmSrc = src;
  },
  /** Warm the browser cache early (no AudioContext needed before a tap). */
  preload(): void {
    if (typeof fetch === 'function') void fetch(BGM_URL).catch(() => undefined);
  },
};
