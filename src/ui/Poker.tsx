import { useState } from 'react';
import type { Card } from '../game/cards';
import { PAYTABLE, deal, draw, evaluate, handName, payOf, type Hand, type PokerRound } from '../game/poker';
import { CardView, ChipPicker, fmt, type GameProps } from './common';
import { sfx } from './sound';

export function Poker({ coins, spend, settle }: GameProps) {
  const [bet, setBet] = useState(100);
  const [round, setRound] = useState<PokerRound | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [held, setHeld] = useState([false, false, false, false, false]);
  const [phase, setPhase] = useState<'bet' | 'hold' | 'done'>('bet');
  const [hand, setHand] = useState<Hand | null>(null);
  const [msg, setMsg] = useState('ベットを選んで、配る');
  const [deck, setDeckKey] = useState(0);

  function onDeal() {
    if (!spend(bet)) return;
    const r = deal();
    setRound(r);
    setCards(r.hand);
    setHeld([false, false, false, false, false]);
    setPhase('hold');
    setHand(null);
    setDeckKey((k) => k + 1);
    const now = evaluate(r.hand);
    setMsg(now === 'none' ? '残すカードをタップして、引きなおす' : `いま: ${handName(now)}。残すカードをタップ`);
    sfx.card();
  }

  function onDraw() {
    if (!round) return;
    const after = draw(round, held);
    const h = evaluate(after);
    setCards(after);
    setHand(h);
    setPhase('done');
    setDeckKey((k) => k + 1);
    const back = bet * payOf(h);
    setMsg(h === 'none' ? '役なし' : `${handName(h)}！ ${fmt(back)} 枚`);
    settle(bet, back, h === 'royal');
  }

  return (
    <div className="game poker">
      <div className="felt">
        <div className="hand" key={deck}>
          {phase === 'bet' && cards.length === 0
            ? Array.from({ length: 5 }, (_, i) => <CardView key={i} back />)
            : cards.map((c, i) => (
                <CardView
                  key={i}
                  card={c}
                  delay={i * 70}
                  held={phase === 'hold' && held[i]}
                  onClick={phase === 'hold' ? () => { sfx.card(); setHeld((h) => h.map((v, k) => (k === i ? !v : v))); } : undefined}
                />
              ))}
        </div>
        <p className="msg">{msg}</p>
      </div>

      <div className="controls">
        <ChipPicker value={bet} onChange={setBet} coins={phase === 'hold' ? 0 : coins} />
        {phase === 'hold' ? (
          <button className="btn gold big" onClick={onDraw}>引きなおす</button>
        ) : (
          <button className="btn gold big" onClick={onDeal} disabled={bet > coins}>配る（{fmt(bet)}）</button>
        )}
      </div>

      <table className="paytable wide">
        <tbody>
          {PAYTABLE.map((p) => (
            <tr key={p.hand} className={hand === p.hand ? 'hit' : ''}>
              <td>{p.name}</td>
              <td>×{p.pay}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
