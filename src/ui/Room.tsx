import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHARS, PLACES, REAL_WIN_SEC, REVIVE_FREEZE_SEC, SITUATIONS, crowdOdds, fixedOdds, guideChances, isReviveRound, makeRace, reviveRealAt, worldTime } from '../game/ippuku';
import { loadSession, roomApi, saveSession, type Session } from '../online/api';
import { ROOM_LOAN, betSec, netOf, type News, type RoomState } from '../online/types';
import { LINES } from '../voice/lines';
import { ChipPicker, fmt } from './common';
import { BetBoard } from './ippuku/BetBoard';
import { RaceView } from './ippuku/RaceView';
import { WinShow } from './ippuku/WinShow';
import { useRaceClock } from './ippuku/useRaceClock';
import { bgm, raceRate } from './bgm';
import { sfx, speak } from './sound';

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

/** みんなで遊ぶ一服レース。URL の ?room=ABCD で入れる */
export function Room({ onExit }: { onExit: () => void }) {
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const urlCode = useMemo(() => new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '', []);
  // URL のルームと、保存してあるルームがちがえば、入りなおす
  const active = session && (!urlCode || urlCode === session.code) ? session : null;

  if (!active) {
    return (
      <Entry
        initialCode={urlCode}
        onJoined={(s) => {
          saveSession(s);
          setSession(s);
          history.replaceState(null, '', `?room=${s.code}`);
        }}
        onExit={onExit}
      />
    );
  }
  return (
    <Play
      session={active}
      onLeave={() => {
        saveSession(null);
        setSession(null);
        history.replaceState(null, '', location.pathname);
        onExit();
      }}
    />
  );
}

function Entry({ initialCode, onJoined, onExit }: { initialCode: string; onJoined: (s: Session) => void; onExit: () => void }) {
  const [name, setName] = useState(() => localStorage.getItem('yanikaji:name') ?? '');
  const [code, setCode] = useState(initialCode);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function go(kind: 'create' | 'join') {
    setErr('');
    setBusy(true);
    try {
      localStorage.setItem('yanikaji:name', name);
      const r = kind === 'create' ? await roomApi.create(name) : await roomApi.join(code, name);
      sfx.chip();
      onJoined(r);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="room-entry">
      <div className="room-entry-box">
        <img src="./img/ippuku/owner.webp" alt="" className="room-entry-owner" />
        <p className="kicker">YANIKASU GRAND PRIX · ONLINE</p>
        <h1>最強ヤニカス王者決定戦！</h1>
        <p className="lead">喫煙所に入った5人のやにかわ。<br />最後まで喫煙所に残って吸ってるのは、だれだ。</p>
        <label className="field">
          <span>あなたの名前</span>
          <input value={name} maxLength={12} onChange={(e) => setName(e.target.value)} placeholder="例: さきやま" />
        </label>
        {initialCode ? (
          <button className="btn gold big" disabled={busy || !name.trim()} onClick={() => go('join')}>ルーム {initialCode} に入る</button>
        ) : (
          <>
            <div className="field-row">
              <input value={code} maxLength={4} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ルーム番号（4文字）" className="code-input" />
              <button className="btn gold" disabled={busy || !name.trim() || code.length !== 4} onClick={() => go('join')}>入る</button>
            </div>
            <p className="or">または</p>
            <button className="btn ghost big" disabled={busy || !name.trim()} onClick={() => go('create')}>ルームを作る</button>
          </>
        )}
        {err && <p className="err">{err}</p>}
        <button className="btn ghost small back" onClick={onExit}>← 1人で遊ぶ</button>
      </div>
    </div>
  );
}

function Play({ session, onLeave }: { session: Session; onLeave: () => void }) {
  const [st, setSt] = useState<RoomState | null>(null);
  const [err, setErr] = useState('');
  const [chip, setChip] = useState(100);
  const [toast, setToast] = useState<News | null>(null);
  const [showAll, setShowAll] = useState(false);
  const offset = useRef(0);
  const seenNews = useRef(0);
  const now = useCallback(() => Date.now() + offset.current, []);

  const refresh = useCallback(async () => {
    const t0 = Date.now();
    try {
      const s = await roomApi.state(session.code, session.pid);
      const t1 = Date.now();
      offset.current = s.now - (t0 + t1) / 2;
      setSt(s);
      setErr('');
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [session]);

  // 2秒ごとに読みにいく（レース中は結果が出るころだけでよいので、ゆっくり）
  useEffect(() => {
    let stop = false;
    let id = 0;
    const loop = async () => {
      await refresh();
      if (stop) return;
      id = window.setTimeout(loop, document.hidden ? 6000 : 2000);
    };
    loop();
    const onVis = () => !document.hidden && refresh();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop = true;
      clearTimeout(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [refresh]);

  // 大当たり速報: 新しい big / win の速報が来たら、上に出す
  useEffect(() => {
    if (!st) return;
    const fresh = st.news.filter((n) => n.id > seenNews.current);
    if (seenNews.current > 0) {
      const hit = fresh.find((n) => n.kind === 'big') ?? fresh.find((n) => n.kind === 'win') ?? fresh.find((n) => n.kind === 'bet');
      if (hit) {
        setToast(hit);
        if (hit.kind === 'big') sfx.big();
        else sfx.tick();
      }
    }
    if (st.news.length) seenNews.current = Math.max(seenNews.current, st.news[0].id);
  }, [st]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const setupKey = st?.setup ? `${st.round}:${st.setup.place}:${st.setup.situations.join(',')}` : '';
  const chances = useMemo(() => {
    if (!st?.setup) return undefined;
    return guideChances({ place: PLACES[st.setup.place], situations: st.setup.situations.map((i) => SITUATIONS[i]) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupKey]);
  const race = useMemo(() => (st?.seed != null ? makeRace(st.seed, isReviveRound(st.round)) : null), [st?.seed, st?.round]);
  const raceT = useRaceClock(st?.phase === 'race' && st.seed != null ? st.raceStart : null, now);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((x) => x + 1), 250);
    return () => clearInterval(id);
  }, []);
  void tick;

  // やにかわの実況（2本目に火をつけたとき）
  const spoke = useRef(new Set<string>());
  useEffect(() => {
    if (!race || !st || st.phase !== 'race') return;
    const w = worldTime(race, raceT);
    const k = `${st.round}:start`;
    if (raceT > 0.3 && raceT < REAL_WIN_SEC && !spoke.current.has(k)) {
      spoke.current.add(k);
      sfx.chip();
      bgm.start();
    }
    const rv = reviveRealAt(race);
    if (rv !== null && raceT >= rv && raceT < REAL_WIN_SEC && !spoke.current.has(`${st.round}:revive`)) {
      spoke.current.add(`${st.round}:revive`);
      sfx.stop();
    }
    if (rv !== null && raceT >= rv + REVIVE_FREEZE_SEC && raceT < REAL_WIN_SEC && !spoke.current.has(`${st.round}:revived`)) {
      spoke.current.add(`${st.round}:revived`);
      sfx.big();
    }
    if (raceT < REAL_WIN_SEC) bgm.setRate(raceRate(raceT, REAL_WIN_SEC));
    for (const kind of ['shacho', 'third', 'kura'] as const) {
      const d = race.events.find((e) => e.kind === kind && e.t <= w);
      if (d && !spoke.current.has(`${st.round}:${kind}`)) {
        spoke.current.add(`${st.round}:${kind}`);
        speak(pick(kind === 'shacho' ? LINES.ippukuShacho : kind === 'third' ? LINES.ippukuThird : LINES.ippukuKura));
      }
    }
    if (raceT >= REAL_WIN_SEC && !spoke.current.has(`${st.round}:goal`)) {
      spoke.current.add(`${st.round}:goal`);
      bgm.stop();
      sfx.big();
    }
  }, [race, raceT, st]);

  useEffect(() => () => bgm.stop(), []);

  async function start() {
    sfx.chip();
    try {
      await roomApi.act({ action: 'start', code: session.code, pid: session.pid });
      speak(pick(LINES.ippuku));
    } catch (e) {
      setErr((e as Error).message);
    }
    refresh();
  }

  async function bet(i: number) {
    if (!st?.me || st.phase !== 'bet' || chip > st.me.coins) return;
    sfx.chip();
    // 先に画面だけ増やしておく
    setSt({ ...st, me: { ...st.me, coins: st.me.coins - chip }, myBets: st.myBets.map((v, k) => (k === i ? v + chip : v)), pools: st.pools.map((v, k) => (k === i ? v + chip : v)) });
    try {
      await roomApi.act({ action: 'bet', code: session.code, pid: session.pid, i, amount: chip });
    } catch (e) {
      setErr((e as Error).message);
    }
    refresh();
  }

  async function share() {
    const url = `${location.origin}${location.pathname}?room=${session.code}`;
    try {
      if (navigator.share) await navigator.share({ title: '最強ヤニカス王者決定戦！', text: `ルーム ${session.code} で最強ヤニカス王者決定戦しよう`, url });
      else {
        await navigator.clipboard.writeText(url);
        setToast({ id: -1, text: 'URL をコピーした', kind: 'info' });
      }
    } catch {
      /* 閉じただけ */
    }
  }

  if (!st) {
    return (
      <div className="room">
        <p className="room-loading">{err || '喫煙所に向かっています……'}</p>
        {err && <button className="btn ghost" onClick={onLeave}>もどる</button>}
      </div>
    );
  }

  const left = Math.max(0, Math.ceil((st.betEnd - now()) / 1000));
  const odds = chances ? crowdOdds(chances, st.pools) : st.pools.map(() => null);
  const guide = chances?.map(fixedOdds);
  const myTotal = st.myBets.reduce((a, b) => a + b, 0);
  const lastWinner = st.last ? CHARS[st.last.winner] : null;
  const myRank = st.players.findIndex((p) => p.me) + 1;

  return (
    <div className="room">
      <header className="hud">
        <button className="btn ghost small" onClick={() => confirm('ルームから出る？（コインはこのルームに残る）') && onLeave()}>出る</button>
        <button className="room-code" onClick={share} aria-label="ルームの URL を送る">ROOM <b>{st.code}</b> 📤</button>
        <div className="coins">
          <span className="coin-icon" />
          {fmt(st.me?.coins ?? 0)}
          {!!st.me?.loans && <span className="debt">借金 {fmt(st.me.loans * ROOM_LOAN)}</span>}
        </div>
      </header>

      {toast && (
        <div key={toast.id} className={`toast ${toast.kind}`} onClick={() => setToast(null)}>
          {toast.kind === 'big' && <span className="toast-label">大当たり速報</span>}
          {toast.text}
        </div>
      )}
      {err && <p className="err center">{err}</p>}

      <main className="room-main">
        {st.phase === 'bet' && st.setup && (
          <>
            <div className={`countdown${left <= 5 ? ' hurry' : ''}`}>
              締め切りまで <b>{left}</b> 秒 · 賭け中 {fmt(myTotal)} 枚
            </div>
            <BetBoard
              place={PLACES[st.setup.place]}
              situations={st.setup.situations.map((i) => SITUATIONS[i])}
              odds={odds}
              others={st.counts}
              guide={guide}
              bets={st.myBets}
              onAdd={bet}
            />
            <div className="controls sticky">
              <ChipPicker value={chip} onChange={setChip} coins={st.me?.coins ?? 0} />
              <p className="hint">子をタップするたびにチップを置く。オッズは目安をもとに、みんなの賭け方で 0.5〜1.5倍に動く</p>
            </div>
          </>
        )}

        {st.phase === 'race' && race && (raceT > 0 ? <RaceView race={race} t={raceT} mine={st.myBets} /> : <div className="countdown big">締め切り！ まもなくスタート</div>)}
        {st.phase === 'race' && !race && <div className="countdown big">締め切り！</div>}
        {st.phase === 'race' && race && raceT >= REAL_WIN_SEC && (() => {
          const w = race.winner;
          const o = odds[w];
          const mine = st.myBets[w];
          return (
            <WinShow char={race.runners[w].char} odds={o}>
              {myTotal > 0 ? (
                <div className={`win-pay ${mine ? 'win' : 'lose'}`}>
                  {mine && o ? `+${fmt(Math.floor(mine * o))} 枚！` : `-${fmt(myTotal)} 枚……`}
                </div>
              ) : (
                <div className="win-note">（今回は見てただけ）</div>
              )}
            </WinShow>
          );
        })()}

        {(st.phase === 'lobby' || st.phase === 'result') && (
          <>
            {st.last && lastWinner && (
              <div className="race-result">
                <p className="race-result-head">
                  第{st.last.round}レース 最後まで吸っていたのは <b>{lastWinner.name}</b>
                  {st.last.odds ? `（×${st.last.odds.toFixed(1)}）` : ''}
                </p>
                <p className="race-result-sub">{st.last.note || 'みんな2本吸った'}</p>
                {st.last.mine ? (
                  <p className={`race-result-pay ${st.last.mine.back > 0 ? 'win' : 'lose'}`}>
                    {st.last.mine.back > 0 ? `+${fmt(st.last.mine.back)} 枚！` : `-${fmt(st.last.mine.bet)} 枚……`}
                  </p>
                ) : (
                  <p className="race-result-sub">（今回は見てただけ）</p>
                )}
              </div>
            )}
            {st.phase === 'lobby' && (
              <p className="room-lead">
                {st.isHost ? 'みんながそろったらスタートを押してね。' : `${st.hostName ?? 'ルームを作った人'} さんがスタートするのを待ってね。`}
                ルーム番号 <b>{st.code}</b> か、上の 📤 で URL を送れるよ
              </p>
            )}
            {st.isHost ? (
              <>
                <button className="btn gold big wide" onClick={start}>{st.round === 0 ? '第1レースを始める' : '次のレースを始める'}</button>
                <p className="hint center">レースを始められるのは、ルームを作ったあなただけ。押すと {betSec(st.round + 1)} 秒の受付が始まる</p>
              </>
            ) : (
              <p className="countdown">⏳ {st.hostName ?? 'ルームを作った人'} さんが{st.round === 0 ? '第1レース' : '次のレース'}を始めるのを待っています</p>
            )}
          </>
        )}

        <section className="ranking">
          <h2>順位 {myRank > 0 && <small>あなたは {myRank} 位</small>}</h2>
          <p className="ranking-rule">点 ＝ コイン − 借金（すっからかんになると {fmt(ROOM_LOAN)}枚借りる）</p>
          <ol>
            {(showAll ? st.players : st.players.slice(0, 10)).map((p, i) => (
              <li key={p.name} className={p.me ? 'me' : ''}>
                <span className="rank">{i + 1}</span>
                <span className="name">{p.name}</span>
                {p.loans > 0 && <span className="loan">借金 {fmt(p.loans * ROOM_LOAN)}</span>}
                <span className={`pts ${netOf(p) < 0 ? 'minus' : ''}`}>{netOf(p) < 0 ? '−' : ''}{fmt(Math.abs(netOf(p)))}</span>
              </li>
            ))}
          </ol>
          {st.players.length > 10 && (
            <button className="btn ghost small" onClick={() => setShowAll(!showAll)}>{showAll ? 'たたむ' : `全員（${st.players.length}人）`}</button>
          )}
        </section>

        <section className="news">
          <h2>速報</h2>
          <ul>
            {st.news.slice(0, 8).map((n) => (
              <li key={n.id} className={n.kind}>{n.text}</li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
