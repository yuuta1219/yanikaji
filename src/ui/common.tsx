import type { Card } from '../game/cards';
import { SUIT_FACE, isRed, rankFace } from '../game/cards';
import { sfx } from './sound';

/** ゲームの画面にわたすもの */
export type GameProps = {
  coins: number;
  /** コインを払う。足りなければ false */
  spend: (n: number) => boolean;
  /** 結果を返す（bet: 賭けた額、back: 戻ってきた額）。コインを足して、オーナーが反応する */
  settle: (bet: number, back: number, jackpot?: boolean) => void;
};

export const CHIPS = [10, 100, 1000, 5000] as const;

export function fmt(n: number) {
  return n.toLocaleString('ja-JP');
}

export function ChipPicker({ value, onChange, coins }: { value: number; onChange: (n: number) => void; coins: number }) {
  return (
    <div className="chips" role="radiogroup" aria-label="チップ">
      {CHIPS.map((c) => (
        <button
          key={c}
          className={`chip chip-${c}${value === c ? ' on' : ''}`}
          disabled={c > coins}
          aria-pressed={value === c}
          onClick={() => {
            sfx.chip();
            onChange(c);
          }}
        >
          {c >= 1000 ? `${c / 1000}K` : c}
        </button>
      ))}
    </div>
  );
}

export function CardView({ card, back, held, onClick, delay = 0 }: { card?: Card; back?: boolean; held?: boolean; onClick?: () => void; delay?: number }) {
  if (!card || back) return <div className="card back" style={{ animationDelay: `${delay}ms` }} />;
  const red = isRed(card);
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`card${red ? ' red' : ''}${held ? ' held' : ''}`} onClick={onClick} style={{ animationDelay: `${delay}ms` }}>
      <span className="rank">{rankFace(card.rank)}</span>
      <span className="suit">{SUIT_FACE[card.suit]}</span>
      {held && <span className="hold">HOLD</span>}
    </Tag>
  );
}
