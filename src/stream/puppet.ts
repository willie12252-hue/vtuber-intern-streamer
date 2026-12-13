import { findCharacterPack } from '../characters/registry';
import { parseRigManifest } from '../characters/parseRig';
import { Live2DPhysicsEngine } from '../engine/physics';
import { Live2DWebGLRenderer } from '../engine/webglRenderer';
import { WebcamFaceTracker } from '../engine/faceTracker';
import {
  EXPRESSION_PRESETS,
  createDefaultParams,
  createDefaultTrackingConfig,
  type ParamId,
  type ParamValues,
  type PhysicsConfig,
  type RenderOptions,
} from '../types/live2d';

const PHYSICS: PhysicsConfig = {
  enabled: true,
  hairStiffness: 1.0,
  hairDamping: 0.72,
  eyeJellyIntensity: 1.15,
  clothIntensity: 1.15,
  earBounce: 1.1,
  bustIntensity: 1.0,
  bustSoftness: 1.0,
  breathEnabled: true,
  breathSpeed: 1.0,
  breathAmp: 1.0,
  autoBlink: true,
  blinkInterval: 3.4,
  ledPulse: true,
};

const HAPPY = EXPRESSION_PRESETS.find((p) => p.id === 'happy')!.params as Partial<ParamValues>;
const SURPRISED = (EXPRESSION_PRESETS.find((p) => p.id === 'surprised') ?? EXPRESSION_PRESETS[0])
  .params as Partial<ParamValues>;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The streamer on screen: one WebGL renderer + physics, driven by idle motion, actions and (optionally) the player's face. */
export class Puppet {
  private renderer: Live2DWebGLRenderer;
  private physics = new Live2DPhysicsEngine();
  private ready = false;
  private last = 0;
  private readonly base = createDefaultParams();
  private readonly work = createDefaultParams();
  private wHappy = 0;
  private wSurp = 0;
  private happyUntil = 0;
  private surpUntil = 0;
  private waveUntil = 0;
  private talkUntil = 0;
  private face: WebcamFaceTracker | null = null;
  private faceCfg = createDefaultTrackingConfig();
  public faceOn = false;
  public view: RenderOptions = {
    showMeshWireframe: false,
    showPivots: false,
    showBounds: false,
    backgroundStyle: 'transparent',
    zoom: 1,
    panX: 0,
    panY: 0,
  };

  constructor(public readonly canvas: HTMLCanvasElement) {
    this.renderer = new Live2DWebGLRenderer(canvas, { onContextRestored: () => void this.load() });
  }

  async load(): Promise<void> {
    const pack = findCharacterPack('ai-next-girl');
    if (!pack) throw new Error('character pack missing');
    const res = await fetch(pack.rigUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const manifest = parseRigManifest((await res.json()) as unknown, pack.id);
    await this.renderer.loadRig(manifest, pack.render);
    const parts: Record<string, { visible: boolean; opacity: number }> = {};
    for (const p of manifest.parts) parts[p.id] = { visible: p.visible, opacity: p.opacity };
    this.renderer.updatePartState(parts);
    this.physics.reset();
    this.ready = true;
  }

  smile(ms = 1800): void {
    this.happyUntil = performance.now() + ms;
  }
  surprise(ms = 1200): void {
    this.surpUntil = performance.now() + ms;
  }
  wave(ms = 1700): void {
    const now = performance.now();
    this.waveUntil = now + ms;
    this.happyUntil = Math.max(this.happyUntil, now + ms * 0.8);
  }
  talk(chars: number): void {
    this.talkUntil = performance.now() + Math.min(3400, 500 + chars * 110);
  }

  async startFace(video: HTMLVideoElement): Promise<boolean> {
    try {
      this.face = this.face ?? new WebcamFaceTracker();
      await this.face.start(video);
      this.faceOn = true;
      return true;
    } catch {
      this.faceOn = false;
      return false;
    }
  }
  stopFace(): void {
    this.face?.stop();
    this.faceOn = false;
  }

  frame(now: number): void {
    if (!this.ready) return;
    const dt = this.last ? (now - this.last) / 1000 : 1 / 60;
    this.last = now;
    const t = now / 1000;
    const w = this.work;
    Object.assign(w, this.base);

    // idle sway, gentler than the studio demo
    w.ParamAngleX = Math.sin(t * 0.7) * 7 + Math.sin(t * 0.31) * 2;
    w.ParamAngleY = Math.sin(t * 0.9) * 4;
    w.ParamAngleZ = Math.cos(t * 0.6) * 3;
    w.ParamBodyAngleX = Math.sin(t * 0.7 - 0.35) * 3.5;
    w.ParamBodyAngleY = Math.sin(t * 0.9 - 0.4) * 1.5;
    w.ParamBodyAngleZ = Math.cos(t * 0.6 - 0.3) * 2.4;
    w.ParamArmL = Math.sin(t * 1.0) * 0.08;
    w.ParamArmR = Math.sin(t * 1.0 + 0.6) * 0.08;
    w.ParamEyeBallX = Math.sin(t * 0.9) * 0.35;
    w.ParamEyeBallY = Math.sin(t * 0.6) * 0.15;

    let autoBlink = true;
    if (this.faceOn && this.face?.isRunning()) {
      const r = this.face.step(this.faceCfg);
      if (r.params && r.telemetry.faceDetected) {
        Object.assign(w, r.params);
        autoBlink = false;
      }
    }

    const k = Math.min(1, dt * 7);
    this.wHappy = lerp(this.wHappy, now < this.happyUntil ? 1 : 0, k);
    this.wSurp = lerp(this.wSurp, now < this.surpUntil ? 1 : 0, k);
    if (this.wHappy > 0.002) {
      for (const key in HAPPY) {
        const id = key as ParamId;
        w[id] = lerp(w[id], HAPPY[id] as number, this.wHappy);
      }
    }
    if (this.wSurp > 0.002) {
      for (const key in SURPRISED) {
        const id = key as ParamId;
        w[id] = lerp(w[id], SURPRISED[id] as number, this.wSurp);
      }
    }

    if (now < this.waveUntil) {
      const left = (this.waveUntil - now) / 1700;
      const env = Math.min(1, left * 4, (1 - left) * 6 + 0.2);
      w.ParamArmR = Math.sin(t * 11) * 0.2 * env;
      w.ParamAngleZ += 7 * env;
      w.ParamBodyAngleZ += 3 * env;
    }
    if (now < this.talkUntil) {
      const left = (this.talkUntil - now) / 1000;
      const env = Math.min(1, left * 5);
      const syl = Math.max(0, Math.sin(t * 12.5) * 0.5 + 0.5) * (0.65 + 0.35 * Math.sin(t * 3.1));
      w.ParamMouthOpenY = Math.max(w.ParamMouthOpenY * 0.4, syl * 0.7 * env);
      w.ParamMouthForm = lerp(w.ParamMouthForm, 0.7, env);
    }
    // keep arms inside the range the rig was cut for
    w.ParamArmL = Math.max(-0.2, Math.min(0.2, w.ParamArmL));
    w.ParamArmR = Math.max(-0.2, Math.min(0.2, w.ParamArmR));

    const out = this.physics.update(dt, w, PHYSICS, autoBlink);
    this.renderer.render(out, this.view);
  }

  dispose(): void {
    this.stopFace();
    this.renderer.dispose();
  }
}
