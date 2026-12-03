/**
 * レース中の BGM。Suno で作った mp3 を public/bgm/ippuku-race.mp3 に置く（なければ鳴らない）。
 * setRate で再生速度を上げて、終盤ほど速くする。
 */
import { isMuted, whenMuted } from './sound';

const SRC = './bgm/ippuku-race.mp3';
/** 再生音量（全体の定数。うるさいと言われたらここを下げる） */
const VOLUME = 0.2;

type W = { __ippukuBgm?: HTMLAudioElement };
// 開発中のホットリロードで二重に鳴らないよう、window に1つだけ持たせる
function el(): HTMLAudioElement {
  const w = window as unknown as W;
  if (!w.__ippukuBgm) {
    const a = new Audio(SRC);
    a.loop = true;
    a.preload = 'auto';
    w.__ippukuBgm = a;
  }
  return w.__ippukuBgm;
}

export const bgm = {
  start() {
    if (isMuted()) return;
    const a = el();
    a.volume = VOLUME;
    a.currentTime = 0;
    a.playbackRate = 1;
    void a.play().catch(() => {
      /* 曲がない・自動再生できないときは鳴らさない */
    });
  },
  setRate(r: number) {
    const a = (window as unknown as W).__ippukuBgm;
    if (a && !a.paused) a.playbackRate = r;
  },
  stop() {
    (window as unknown as W).__ippukuBgm?.pause();
  },
};

whenMuted(() => bgm.stop());

/** レースの進み（秒）から再生速度。最後の 45% で 1.0 → 1.25 */
export function raceRate(t: number, winSec: number) {
  const p = Math.max(0, (t / winSec - 0.55) / 0.45);
  return 1 + 0.25 * Math.min(1, p);
}
