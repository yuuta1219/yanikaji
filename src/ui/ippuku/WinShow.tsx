import { useMemo, type ReactNode } from 'react';
import type { Char } from '../../game/ippuku';

const COLORS = ['#ffd84a', '#ff5d8f', '#5ad1ff', '#8ef0a8', '#ffffff', '#ff9a3c', '#c49bff'];

/** 決着したらその場で出す表彰（紙吹雪＋ドパ書き） */
export function WinShow({ char, odds, note, children }: { char: Char; odds?: number | null; note?: string; children?: ReactNode }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 80 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.6,
        dur: 2.4 + Math.random() * 2.2,
        rot: Math.random() * 360,
        w: 6 + Math.random() * 7,
        color: COLORS[i % COLORS.length],
        sway: (Math.random() - 0.5) * 120,
      })),
    [],
  );
  return (
    <div className="win-show" role="dialog" aria-label={`${char.name} の勝ち`}>
      <div className="win-rays" aria-hidden />
      <div className="win-confetti" aria-hidden>
        {bits.map((b, i) => (
          <i
            key={i}
            style={{
              left: `${b.left}%`,
              width: b.w,
              height: b.w * 1.6,
              background: b.color,
              animationDelay: `${b.delay}s`,
              animationDuration: `${b.dur}s`,
              ['--rot' as string]: `${b.rot}deg`,
              ['--sway' as string]: `${b.sway}px`,
            }}
          />
        ))}
      </div>
      <div className="win-card">
        <div className="win-sfx left" aria-hidden>ドン!!</div>
        <div className="win-sfx right" aria-hidden>ドドン!!</div>
        <div className="win-dopa">優勝</div>
        <div className="win-sub">最後まで吸ってた！</div>
        <div className="win-hero">
          <div className="win-burst" aria-hidden />
          <img src={`./img/ippuku/${char.id}.webp`} alt={char.name} draggable={false} />
        </div>
        <div className="win-name">
          {char.name}
          {odds ? <span className="win-odds">×{odds.toFixed(1)}</span> : null}
        </div>
        {note && <div className="win-note">{note}</div>}
        {children && <div className="win-extra">{children}</div>}
      </div>
    </div>
  );
}
