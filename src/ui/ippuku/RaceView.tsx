import { HAPPEN_LIST, REVIVE_FREEZE_SEC, clock, reviveRealAt, stateAt, worldTime, type Race, type SpanKind } from '../../game/ippuku';

/** カメラの左上に出すハプニングの札 */
const BADGE: Record<SpanKind, string> = {
  shacho: '✨ 社長',
  lighter: '🔥 ライター切れ',
  drop: '💥 火種ポロリ',
  joushi: '👀 上司が見てる',
  gacha: '📱 ガチャ中',
  kura: '😵 ヤニクラ',
  call: '📞 電話中',
  sleep: '💤 寝落ち',
  revive: '🌈 復活のヤニカス',
};
/** 復活してから、派手な演出を出しつづける画面の秒 */
const REVIVE_SHOW_SEC = 3.6;
const NAME = Object.fromEntries(HAPPEN_LIST.map((h) => [h.kind, h])) as Record<SpanKind, (typeof HAPPEN_LIST)[number]>;

/** 出ていった順に 5着 → 2着。最後に残った子が1着 */
const RANK = ['5着', '4着', '3着', '2着', '1着'];

/** 喫煙所カメラ5窓。t はレースが始まってからの画面の秒 */
export function RaceView({ race, t, mine }: { race: Race; t: number; mine?: readonly number[] }) {
  // 決着したあとも、1着の子は吸い続けている（出ていく前で時計を止める）
  const w = Math.min(worldTime(race, t), race.runners[race.winner].out - 0.5);
  // 復活のヤニカス: 止まっている（freeze）→ よみがえる派手な演出（rising）→ 吸い続ける
  const rv = race.revive;
  const rvAt = reviveRealAt(race);
  const freeze = rvAt !== null && t >= rvAt && t < rvAt + REVIVE_FREEZE_SEC;
  const rising = rvAt !== null && t >= rvAt + REVIVE_FREEZE_SEC && t < rvAt + REVIVE_FREEZE_SEC + REVIVE_SHOW_SEC;
  const back = !!rv && t >= (rvAt ?? 0) + REVIVE_FREEZE_SEC;
  // 着順: よみがえるまでは、復活する子がいちばん先に脱落した扱い。よみがえったら繰り下がる
  const rankOrder = rv && !back ? [rv.who, ...race.order.filter((i) => i !== rv.who)] : race.order;
  // よみがえる子は、止まっているあいだも倒れたまま（よみがえる瞬間まで見せない）
  const st = (i: number) => stateAt(race.runners[i], rv && !back && i === rv.who ? Math.min(w, rv.at - 1e-6) : w);
  const outs = rankOrder.filter((i) => st(i).out && !(rv && back && i === rv.who));
  const decided = outs.length >= race.runners.length - 1;
  const recent = race.events.filter((e) => e.t <= w && e.t > w - worldTime(race, 2.6));
  // 演出は短すぎると見えないので、画面で最低 2.8 秒は出す
  const minSpan = worldTime(race, 2.8);
  const active = (i: number) => race.runners[i].spans.filter((x) => x.kind !== 'shacho' && w >= x.from && w < Math.max(x.to, x.from + minSpan)).at(-1);
  // カットイン: 始まったばかりのハプニング（画面で 2.2 秒）
  const cut = race.runners
    .flatMap((r, i) => r.spans.map((x) => ({ ...x, i })))
    .filter((x) => x.kind !== 'revive' && x.from <= w && x.from > w - worldTime(race, 2.2) && !decided)
    .sort((a, b) => b.from - a.from)[0];
  const big = [...race.events].reverse().find((e) => e.big && e.t <= w && e.t > w - worldTime(race, 3.2));

  return (
    <div className={`race${freeze ? ' frozen' : ''}${rising ? ' rising' : ''}`}>
      <div className="race-cams">
        {race.runners.map((r, i) => {
          const s = st(i);
          const rank = outs.indexOf(i);
          const won = decided && i === race.winner;
          const say = [...recent].reverse().find((e) => e.who === i);
          const boss = !!r.shacho && w >= r.shacho.at && w < r.shacho.until && !s.out;
          const hap = rv && !back && i === rv.who ? undefined : active(i);
          // ヤニクラの子は出ていかず、その場で倒れたまま（白目）
          const down = s.out && r.kura;
          const revived = !!rv && rv.who === i && back;
          return (
            <div key={r.char.id} className={`cam${s.out ? ' out' : ''}${won ? ' first' : ''}${mine?.[i] ? ' mine' : ''}${boss ? ' boss' : ''}${hap ? ` hap hap-${hap.kind}` : ''}${down ? ' down' : ''}${revived ? ' revived' : ''}${revived && rising ? ' rising' : ''}`}>
              <div className="cam-bg" style={{ backgroundImage: 'url(./img/ippuku/room.jpg)' }} />
              {/* 社長はやにかわの奥。カメラの走査線（.cam::after）が両方にかかるよう、z-index は付けず並び順で重ねる */}
              {boss && <img className="cam-boss" src="./img/ippuku/shacho.webp" alt="社長" draggable={false} />}
              {down ? (
                <img
                  className="cam-down"
                  src={`./img/ippuku/down-${r.char.id}.webp`}
                  alt={`${r.char.name}（倒れた）`}
                  draggable={false}
                  // 倒れた絵がないときは、立ち絵を横にして代わりにする
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.classList.contains('fallback')) return;
                    img.classList.add('fallback');
                    img.src = `./img/ippuku/${r.char.id}.webp`;
                  }}
                />
              ) : (
                <img className="cam-char" src={`./img/ippuku/${r.char.id}.webp`} alt={r.char.name} draggable={false} />
              )}
              {boss && <div className="cam-chance">チャンス！</div>}
              {hap && <div key={`fx${hap.from}`} className="cam-fx" aria-hidden />}
              <div className="cam-rec">● CAM{i + 1}</div>
              {hap && <div key={`b${hap.from}`} className="cam-hap">{BADGE[hap.kind]}</div>}
              {s.cig >= 2 && !s.out && <div className={`cam-second${s.cig >= 3 ? ' third' : ''}`}>{s.cig}本目</div>}
              {say && !s.out && (
                <div key={`${say.t}`} className={`cam-say${say.big ? ' big' : ''}${say.text.startsWith('社長「') ? ' right' : ''}`}>
                  {say.text}
                </div>
              )}
              {s.out && rank >= 0 && <div className="cam-stamp">{RANK[rank]}<small>{r.kura ? 'ヤニクラ' : r.called ? '電話' : r.shacho ? '社長と退室' : r.happens.includes('joushi') ? '上司に見られた' : '退室'}</small></div>}
              {won && <div className="cam-stamp win">1着<small>{revived ? '復活のヤニカス' : 'まだ吸ってる'}</small></div>}
              {revived && rising && (
                <div className="cam-revive" aria-hidden>
                  <b>復活！！</b>
                </div>
              )}
              <div className="cam-foot">
                <b>{r.char.name}</b>
                {mine?.[i] ? <span className="cam-mine">賭け中</span> : null}
                {!s.out && <span className={`cig-pct${s.left < 0.25 ? ' low' : ''}`}>{s.lit || s.left < 1 ? `${Math.round(s.left * 100)}%` : '火待ち'}</span>}
                <div className={`cig${s.left < 0.25 ? ' low' : ''}`} aria-label={`残り ${Math.round(s.left * 100)}%`}>
                  <span className="cig-filter" />
                  <span className="cig-track">
                    <span className="cig-paper" style={{ width: `${s.left * 100}%` }} />
                    {s.lit && <span className="cig-ember" style={{ left: `${s.left * 100}%` }} />}
                    <span className="cig-ash" style={{ left: `${s.left * 100}%`, width: `${s.ash * 100}%` }} />
                    {s.flicks > 0 && s.lit && <span key={s.flicks} className="cig-fall" style={{ left: `${s.left * 100}%` }} />}
                  </span>
                </div>
              </div>
              {s.lit && (
                <div className="smoke" aria-hidden>
                  <i />
                  <i />
                  <i />
                </div>
              )}
            </div>
          );
        })}
        {cut && (
          <div key={`${cut.i}:${cut.from}`} className={`race-cutin cut-${cut.kind}`} aria-live="polite">
            <span className="cutin-tag">{cut.kind === 'shacho' ? 'チャンス到来！' : 'ハプニング発生！'}</span>
            <b>
              {NAME[cut.kind].icon} {race.runners[cut.i].char.name}：{NAME[cut.kind].name}
            </b>
          </div>
        )}
        {/* 社長・倒れた絵を先に読みこんでおく（出た瞬間に見えるように） */}
        {race.runners.filter((x) => x.kura).map((x) => <img key={x.char.id} src={`./img/ippuku/down-${x.char.id}.webp`} alt="" hidden />)}
        <img src="./img/ippuku/shacho.webp" alt="" hidden />
        {freeze && rv && (
          <div className="revive-dark" role="status">
            <div className="revive-logo">
              <small>まさかの——</small>
              <b>復活の</b>
              <b className="big">ヤニカス</b>
            </div>
            <p className="revive-who">{race.runners[rv.who].char.name} の目が……ひらいた</p>
          </div>
        )}
        {rising && rv && (
          <div className="revive-burst" aria-hidden>
            <div className="revive-rays" />
            <div className="revive-flash" />
            {Array.from({ length: 36 }, (_, k) => (
              <i key={k} style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 9) * 0.09}s`, background: `hsl(${(k * 40) % 360} 100% 60%)` }} />
            ))}
            <div className="revive-call">
              🌈 {race.runners[rv.who].char.name} 復活！！
              <small>{race.runners[rv.who].cigs}本まで吸いつづける！</small>
            </div>
          </div>
        )}
        <div className="cam info">
          <div className="race-clock" aria-label={clock(w)}>
            {[...clock(w)].map((ch, k) => (
              <span key={k} className={ch === ':' ? 'colon' : ''}>{ch}</span>
            ))}
          </div>
          <div className="race-place">{race.place.name}</div>
          <div className="race-ticker">{big ? `${race.runners[big.who].char.name}: ${big.text}` : decided ? `${race.runners[race.winner].char.name} が最後まで残った！` : outs.length ? `${race.runners[outs[outs.length - 1]].char.name} が${race.runners[outs[outs.length - 1]].kura ? '倒れた' : '出ていった'}（残り${race.runners.length - outs.length}人）` : '一服中……'}</div>
        </div>
      </div>
    </div>
  );
}
