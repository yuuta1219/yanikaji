/** 効果音（WebAudio で鳴らす小さな音）とボイス */
import voices from '../voice/voices.json';
import { voiceKey } from '../voice/lines';

let ctx: AudioContext | null = null;
let muted = false;
try {
  muted = localStorage.getItem('yanikaji:muted') === '1';
} catch {
  /* なくてよい */
}

/** 音を消したときに呼ぶ（BGM を止める） */
let onMute: (() => void) | null = null;
export function whenMuted(f: () => void) {
  onMute = f;
}

export function isMuted() {
  return muted;
}
export function setMuted(m: boolean) {
  muted = m;
  if (m) {
    current?.pause();
    onMute?.();
  }
  try {
    localStorage.setItem('yanikaji:muted', m ? '1' : '0');
  } catch {
    /* なくてよい */
  }
}

/** BGM からも使う */
export function audioCtx(): AudioContext | null {
  return ac();
}

function ac(): AudioContext | null {
  if (muted) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.08, at = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur);
}

export const sfx = {
  chip: () => tone(1400, 0.06, 'triangle', 0.06),
  card: () => tone(500, 0.05, 'square', 0.03),
  tick: () => tone(900, 0.03, 'square', 0.02),
  stop: () => tone(220, 0.12, 'triangle', 0.1),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, i * 0.09)),
  big: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, i * 0.1)),
  lose: () => [330, 262].forEach((f, i) => tone(f, 0.3, 'sine', 0.06, i * 0.15)),
};

const HAVE = new Set<string>(voices);
let current: HTMLAudioElement | null = null;

/** やにかわのセリフを鳴らす（声があるときだけ） */
export function speak(text: string) {
  current?.pause();
  if (muted) return;
  const key = voiceKey(text);
  if (!HAVE.has(key)) return;
  const a = new Audio(`./voice/${key}.mp3`);
  current = a;
  // 画面が変わった瞬間に鳴ると早すぎるので、少し待つ
  setTimeout(() => {
    if (current === a && !muted) void a.play().catch(() => {});
  }, 200);
}
