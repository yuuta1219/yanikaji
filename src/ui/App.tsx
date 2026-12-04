import { useCallback, useEffect, useRef, useState } from 'react';
import { START_COINS, loadSave, newSave, reaction, writeSave, type Save } from '../game/wallet';
import { LINES, type Scene as LineScene } from '../voice/lines';
import { Baccarat } from './Baccarat';
import { Ippuku } from './Ippuku';
import { CharGuide } from './ippuku/CharGuide';
import { HowTo } from './ippuku/HowTo';
import { fmt, type GameProps } from './common';
import { Poker } from './Poker';
import { Room } from './Room';
import { Roulette } from './Roulette';
import { Slots } from './Slots';
import { isMuted, setMuted, sfx, speak } from './sound';

type Screen = 'title' | 'floor' | 'roulette' | 'slots' | 'poker' | 'baccarat' | 'ippuku' | 'room';
type GameId = 'roulette' | 'slots' | 'poker' | 'baccarat' | 'ippuku';

/** フロアの絵（public/img/floor.jpg）の上で、施設がある場所（%） */
const SPOTS: { id: GameId | 'bar'; name: string; sub: string; left: number; top: number; w: number; h: number }[] = [
  { id: 'roulette', name: 'ルーレット', sub: '赤か黒か、数字か', left: 6.5, top: 10.5, w: 30.5, h: 27 },
  { id: 'slots', name: 'スロット', sub: 'やにかわ3つで500倍', left: 57.5, top: 10.5, w: 38.5, h: 23.5 },
  { id: 'poker', name: 'ポーカー', sub: 'ジャックス・オア・ベター', left: 5.5, top: 60, w: 31, h: 33 },
  { id: 'baccarat', name: 'バカラ', sub: 'プレイヤーかバンカーか', left: 61.5, top: 64.5, w: 33, h: 29 },
  { id: 'bar', name: 'オーナーのバー', sub: 'やにかわがいる', left: 36, top: 34, w: 28, h: 33 },
];

const GAME_NAME: Record<GameId, string> = { roulette: 'ルーレット', slots: 'スロット', poker: 'ポーカー', baccarat: 'バカラ', ippuku: 'ひとりで練習' };

const RACERS = ['normal', 'wizard', 'detective', 'owner', 'engineer'];

function pick<T>(a: readonly T[]): T {
  return a[Math.floor(Math.random() * a.length)];
}

export function App() {
  const [save, setSave] = useState<Save | null>(() => loadSave());
  const [screen, setScreen] = useState<Screen>(() => (new URLSearchParams(location.search).has('room') ? 'room' : 'title'));
  const [line, setLine] = useState<string | null>(null);
  const [lineId, setLineId] = useState(0);
  const [muted, setMutedState] = useState(isMuted());
  const [flash, setFlash] = useState<{ n: number; id: number } | null>(null);
  const queue = useRef<number[]>([]);
  /** save をすぐ読めるように ref にも持つ（setState の更新関数はすぐ呼ばれるとは限らない） */
  const saveRef = useRef(save);
  const update = useCallback((next: Save) => {
    saveRef.current = next;
    setSave(next);
  }, []);


  const say = useCallback((text: string) => {
    setLine(text);
    setLineId((i) => i + 1);
    speak(text);
  }, []);
  const sayScene = useCallback((s: LineScene) => say(pick(LINES[s])), [say]);

  /** 何本かのセリフを順に言う（入店のあいさつ） */
  const sayAll = useCallback(
    (texts: readonly string[]) => {
      queue.current.forEach((t) => clearTimeout(t));
      queue.current = [];
      let at = 0;
      for (const t of texts) {
        queue.current.push(window.setTimeout(() => say(t), at));
        at += 900 + t.length * 140;
      }
    },
    [say],
  );

  useEffect(() => {
    if (save) writeSave(save);
  }, [save]);

  // 吹き出しは、読み終わるくらいの時間で消す
  useEffect(() => {
    if (!line) return;
    const t = window.setTimeout(() => setLine(null), 3500 + line.length * 120);
    return () => clearTimeout(t);
  }, [line, lineId]);

  // 開発用: window.__go('roulette') で画面を切りかえる
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__go = (s: Screen) => {
      if (!saveRef.current) update(newSave());
      setScreen(s);
    };
    (window as unknown as Record<string, unknown>).__coins = (n: number) => update({ ...(saveRef.current ?? newSave()), coins: n });
    (window as unknown as Record<string, unknown>).__say = (t: string) => say(t);
  }, [update, say]);

  function enter(fresh: boolean) {
    sfx.chip();
    if (fresh || !save) {
      update(newSave());
      setScreen('floor');
      sayAll(LINES.welcome);
    } else {
      setScreen('floor');
      sayScene('welcomeBack');
    }
  }

  /** ひとりで一服レース（カジノのコインを使う） */
  function practice() {
    sfx.chip();
    if (!saveRef.current) update(newSave());
    setScreen('ippuku');
    sayScene('ippuku');
  }

  function open(id: GameId | 'bar') {
    sfx.chip();
    if (id === 'bar') return sayScene('bar');
    setScreen(id);
    sayScene(id);
  }

  const spend = useCallback(
    (n: number) => {
      const s = saveRef.current;
      if (!s || s.coins < n) return false;
      update({ ...s, coins: s.coins - n });
      return true;
    },
    [update],
  );

  const settle = useCallback(
    (bet: number, back: number, jackpot = false) => {
      const s = saveRef.current;
      if (!s) return;
      const r = reaction(bet, back);
      setFlash({ n: back - bet, id: Date.now() });
      let next: LineScene | null =
        jackpot ? 'jackpot' : r === 'bigWin' ? 'bigWin' : r === 'win' ? (Math.random() < 0.6 ? 'win' : null) : r === 'lose' ? (Math.random() < 0.4 ? 'lose' : null) : null;
      if (jackpot || r === 'bigWin') sfx.big();
      else if (r === 'win') sfx.win();
      else if (r === 'lose') sfx.lose();
      let n: Save = { ...s, coins: s.coins + back };
      n.best = Math.max(n.best, n.coins);
      if (n.coins >= 100000 && !n.richSaid) {
        n.richSaid = true;
        next = 'rich';
      }
      if (n.coins <= 0) {
        n = { ...n, coins: START_COINS, loans: n.loans + 1 };
        next = 'broke';
      }
      update(n);
      if (next) sayScene(next);
    },
    [sayScene, update],
  );

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  if (screen === 'room') return <Room onExit={() => setScreen('title')} />;

  if (screen === 'title' || !save) {
    return (
      <>
      <div className="title-screen yk" style={{ backgroundImage: 'url(./img/ippuku/room.jpg)' }}>
        <div className="title-box">
          <p className="kicker">YANIKASU GRAND PRIX</p>
          <h1 className="yk-title">
            <span className="yk-sub">最強</span>
            ヤニカス
            <span className="yk-sub">王者決定戦！</span>
          </h1>
          <p className="lead">喫煙所に5人のやにかわ。<br />最後まで吸ってるのは、だれだ。</p>
          <div className="yk-racers" aria-hidden>
            {RACERS.map((id, i) => (
              <img key={id} src={`./img/ippuku/${id}.webp`} alt="" style={{ animationDelay: `${i * 0.12}s` }} draggable={false} />
            ))}
          </div>
          <div className="title-btns">
            <button className="btn gold big" onClick={() => { sfx.chip(); setScreen('room'); }}>🚬 みんなで遊ぶ</button>
            <button className="btn ghost" onClick={practice}>ひとりで練習</button>
          </div>
          <button className="yk-extra" onClick={() => (save ? enter(false) : enter(true))}>おまけ：ヤニかわカジノ →</button>
          <p className="note">音が出ます · 本物のお金は使いません</p>
        </div>
        <a className="yk-scroll" href="#howto">▼ 遊び方・キャラ紹介</a>
        <footer className="credit">VOICEVOX:あんこもん</footer>
      </div>
      <HowTo />
      <CharGuide />
      </>
    );
  }

  const game: GameProps = { coins: save.coins, spend, settle };
  const inGame = screen !== 'floor';

  return (
    <div className={`app ${screen}`}>
      <header className="hud">
        {screen === 'ippuku' ? (
          <button className="btn ghost small" onClick={() => { sfx.chip(); setScreen('title'); }}>← もどる</button>
        ) : inGame ? (
          <button className="btn ghost small" onClick={() => { sfx.chip(); setScreen('floor'); sayScene('floor'); }}>← フロア</button>
        ) : (
          <button className="btn ghost small" onClick={() => setScreen('title')}>タイトル</button>
        )}
        <div className="hud-title">{inGame ? GAME_NAME[screen as GameId] : 'ヤニかわカジノ'}</div>
        <div className="coins" aria-label="コイン">
          <span className="coin-icon" />
          {fmt(save.coins)}
          {flash && flash.n !== 0 && (
            <span key={flash.id} className={`delta ${flash.n > 0 ? 'up' : 'down'}`}>{flash.n > 0 ? '+' : ''}{fmt(flash.n)}</span>
          )}
        </div>
        <button className="btn ghost small icon" onClick={toggleMute} aria-label={muted ? '音を出す' : '音を消す'}>{muted ? '🔇' : '🔊'}</button>
      </header>

      <main className="stage">
        {screen === 'floor' && (
          <div className="floor">
            <div className="floor-map">
              <img src="./img/floor.jpg" alt="カジノのフロアを上から見た絵" draggable={false} />
              {SPOTS.map((s) => (
                <button key={s.id} className={`spot ${s.id}`} style={{ left: `${s.left}%`, top: `${s.top}%`, width: `${s.w}%`, height: `${s.h}%` }} onClick={() => open(s.id)}>
                  <span className="spot-tag">
                    <b>{s.name}</b>
                    <small>{s.sub}</small>
                  </span>
                </button>
              ))}
            </div>
            <div className="floor-extra">
              <button className="btn gold big" onClick={() => { sfx.chip(); setScreen('title'); }}>🚬 最強ヤニカス王者決定戦にもどる</button>
            </div>
            <p className="floor-hint">遊びたい台をクリック · 借りた回数 {save.loans} · 最高 {fmt(save.best)} 枚</p>
          </div>
        )}
        {screen === 'roulette' && <Roulette {...game} />}
        {screen === 'slots' && <Slots {...game} />}
        {screen === 'poker' && <Poker {...game} />}
        {screen === 'baccarat' && <Baccarat {...game} />}
        {screen === 'ippuku' && <Ippuku {...game} onEvent={(k) => sayScene(k === 'shacho' ? 'ippukuShacho' : k === 'third' ? 'ippukuThird' : 'ippukuKura')} />}
      </main>

      <aside className={`owner${inGame ? ' mini' : ''}`}>
        <img src="./img/owner.webp" alt="オーナーのやにかわ" />
        {line && (
          <div className="bubble" key={lineId} onClick={() => setLine(null)}>
            <span className="who">やにかわ</span>
            {line}
          </div>
        )}
      </aside>
    </div>
  );
}
