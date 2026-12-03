import { CHARS, HAPPEN_LIST, placeEffect, type Place, type Situation } from '../../game/ippuku';
import { fmt } from '../common';

/** 賭ける画面: 場面と、5人の状況とオッズ。カードをタップすると、選んだチップを置く */
export function BetBoard({
  place,
  situations,
  odds,
  bets,
  others,
  guide,
  onAdd,
  disabled,
}: {
  place: Place;
  situations: readonly Situation[];
  odds: readonly (number | null)[];
  bets: readonly number[];
  /** ほかの人の賭け（人数）。オンラインのときだけ */
  others?: readonly number[];
  /** 勝率から見積もった目安のオッズ。オンラインのときだけ */
  guide?: readonly number[];
  onAdd: (i: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="betboard">
      <div className="place-card">
        <span className="place-label">いまの場面</span>
        <b>{place.name}</b>
        <small>{place.hint}</small>
        <p className="place-rule">場面の効き方は子の性格しだい。状況は1人ずつちがう。いちばん最後まで喫煙所に残って吸っていた子が勝ち。基本はみんな2本。たまにヤニクラで倒れる子や、話が盛りあがって3本目にいく子がいる。2回に1回は社長が乱入。ほかにもライター切れ・火種ポロリ・上司の見回り・ガチャ沼など、見えないハプニングが起きる。</p>
        <details className="hap-list">
          <summary>ハプニング一覧（見えないところで起きる）</summary>
          <ul>
            {HAPPEN_LIST.map((h) => (
              <li key={h.kind}>
                <span className="hap-icon">{h.icon}</span>
                <span className="hap-body">
                  <b>{h.name}</b>
                  <small className="hap-rate">{h.rate}</small>
                  <span className="hap-what">{h.what}</span>
                  <span className={`hap-effect${h.effect.includes('不利') ? ' bad' : ''}`}>{h.effect}</span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      </div>
      <img src="./img/ippuku/shacho.webp" alt="" hidden />
      <div className="runners">
        {CHARS.map((c, i) => (
          <button key={c.id} className={`runner${bets[i] ? ' on' : ''}`} onClick={() => onAdd(i)} disabled={disabled}>
            <span className="runner-face" style={{ backgroundImage: `url(./img/ippuku/${c.id}.webp)` }} />
            <span className="runner-body">
              <b>
                {i + 1}. {c.name}
              </b>
              <small className="runner-desc">{c.desc}</small>
              <span className="runner-sit">「{situations[i].text}」</span>
              <span className="runner-place">場面 → {placeEffect(c, place)}</span>
            </span>
            <span className="runner-odds">
              <b>{odds[i] === null ? '—' : `×${odds[i]!.toFixed(1)}`}</b>
              {others && <small>{others[i]}人{guide ? ` · 目安×${guide[i].toFixed(1)}` : ''}</small>}
              {bets[i] > 0 && <span className="runner-bet">{fmt(bets[i])}</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
