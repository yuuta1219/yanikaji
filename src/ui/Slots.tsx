import { useEffect, useRef, useState } from 'react';
import { SYMBOLS, faceOf, slotMultiplier, spinReels, type Sym } from '../game/slots';

/** 絵柄。いちばん上の役（yani）だけ、やにかわの顔の絵 */
function Face({ id }: { id: Sym }) {
  return id === 'yani' ? <img className="sym-img" src="./img/face.webp" alt="やにかわ" /> : <>{faceOf(id)}</>;
}
import { fmt, type GameProps } from './common';
import { sfx } from './sound';

const BETS = [10, 100, 1000];
const STOP_AT = [900, 1400, 1900];

export function Slots({ coins, spend, settle }: GameProps) {
  const [bet, setBet] = useState(100);
  const [reels, setReels] = useState<Sym[]>(['bell', 'yani', 'diamond']);
  const [rolling, setRolling] = useState([false, false, false]);
  const [msg, setMsg] = useState('ベットを選んで、スピン');
  const [win, setWin] = useState(false);
  const timers = useRef<number[]>([]);
  const rollingRef = useRef([false, false, false]);

  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  const busy = rolling.some(Boolean);

  function go() {
    if (busy || !spend(bet)) return;
    const final = spinReels();
    setWin(false);
    setMsg('……');
    setRolling([true, true, true]);
    const flick = window.setInterval(() => {
      setReels((r) => r.map((s, i) => (rollingRef.current[i] ? SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].id : s)));
    }, 70);
    rollingRef.current = [true, true, true];
    STOP_AT.forEach((ms, i) => {
      timers.current.push(
        window.setTimeout(() => {
          rollingRef.current[i] = false;
          sfx.stop();
          setReels((r) => r.map((s, k) => (k === i ? final[i] : s)));
          setRolling((r) => r.map((v, k) => (k === i ? false : v)));
          if (i === 2) {
            clearInterval(flick);
            const m = slotMultiplier(final);
            const back = bet * m;
            setWin(m > 1);
            setMsg(m === 0 ? 'はずれ' : m === 1 ? 'チェリー！ 賭け金が戻った' : `${m}倍！ ${fmt(back)} 枚`);
            settle(bet, back, final.every((s) => s === 'yani'));
          }
        }, ms),
      );
    });
  }
  return (
    <div className="game slots">
      <div className={`machine${win ? ' won' : ''}`}>
        <div className="lamps">{Array.from({ length: 9 }, (_, i) => <span key={i} />)}</div>
        <div className="reels">
          {reels.map((s, i) => (
            <div key={i} className={`reel${rolling[i] ? ' rolling' : ''}`}>
              <span><Face id={s} /></span>
            </div>
          ))}
        </div>
        <p className="msg">{msg}</p>
      </div>

      <div className="controls">
        <div className="chips">
          {BETS.map((b) => (
            <button key={b} className={`chip chip-${b}${bet === b ? ' on' : ''}`} onClick={() => { sfx.chip(); setBet(b); }} disabled={busy || b > coins}>
              {b >= 1000 ? `${b / 1000}K` : b}
            </button>
          ))}
        </div>
        <button className="btn gold big" onClick={go} disabled={busy || bet > coins}>スピン</button>
      </div>

      <table className="paytable">
        <tbody>
          {[...SYMBOLS].reverse().map((s) => (
            <tr key={s.id}>
              <td className="pt-sym"><Face id={s.id} /><Face id={s.id} /><Face id={s.id} /></td>
              <td>×{s.three}</td>
            </tr>
          ))}
          <tr><td>🍒🍒＊</td><td>×2</td></tr>
          <tr><td>🍒＊＊</td><td>×1</td></tr>
        </tbody>
      </table>
    </div>
  );
}
