import { CHARS, type Char, type CharId } from '../../game/ippuku';

/** タイトル画面のキャラ紹介。数字（ゲージ）はゲームの設定値から出す */
const PROFILE: Record<CharId, { catch: string; text: string; tip: string }> = {
  normal: {
    catch: '安定のいつもの子',
    text: '服も着ていない、いつものやにかわ。毎回だいたい同じペースで吸う。大崩れしないかわりに、大化けもしない。',
    tip: '迷ったらこの子。どの場面でもそこそこ',
  },
  wizard: {
    catch: '火は魔法でつける',
    text: '指先の炎で火をつける。その日の調子の波がいちばん大きく、ノッた日は誰より長く残り、だめな日はあっさり帰る。',
    tip: '一発逆転の大穴狙いに',
  },
  detective: {
    catch: '考えごとが長い',
    text: '虫めがねで灰を観察しながら、ぶつぶつ推理する。話がはずむ場面になると、どんどん長居する。',
    tip: '雑談が盛りあがりそうな場面なら本命',
  },
  owner: {
    catch: '1本を味わう紳士',
    text: '口ひげをなでながら、1本をゆっくり味わう。急がされてもペースを崩さない、いちばんの安定派。',
    tip: 'みんなが急ぐ場面ほど強い',
  },
  engineer: {
    catch: '読めない大穴',
    text: '夜勤明けでふらふら。急ぐ場面では爆速で吸いきるのに、のんびりした場面では激遅。ときどき立ったまま寝落ちする（そのあいだは止まる）。',
    tip: '当たれば大きい。寝落ちを信じろ',
  },
};

/** 5人のなかで 1〜5 にならす */
function scale(get: (c: Char) => number, invert = false): (c: Char) => number {
  const xs = CHARS.map(get);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  return (c) => {
    const f = hi > lo ? (get(c) - lo) / (hi - lo) : 0.5;
    return 1 + Math.round((invert ? 1 - f : f) * 4);
  };
}

const STATS: { label: string; of: (c: Char) => number }[] = [
  { label: '吸う長さ', of: scale((c) => c.base) },
  { label: '安定感', of: scale((c) => c.spread, true) },
  { label: '場面の影響', of: scale((c) => c.haste) },
  { label: '話しこみ', of: scale((c) => c.chat) },
];

export function CharGuide() {
  return (
    <section className="yk-guide" id="chars">
      <p className="kicker">ENTRY</p>
      <h2>出走やにかわ紹介</h2>
      <p className="yk-guide-lead">最後まで喫煙所に残って吸っていた子が勝ち。場面と、その日の状況を見て賭けよう。</p>
      <div className="yk-cards">
        {CHARS.map((c, i) => {
          const p = PROFILE[c.id];
          return (
            <article key={c.id} className={`yk-card c-${c.id}`}>
              <div className="yk-card-pic" style={{ backgroundImage: 'url(./img/ippuku/room.jpg)' }}>
                <img src={`./img/ippuku/${c.id}.webp`} alt={c.name} loading="lazy" draggable={false} />
                <span className="yk-card-no">{i + 1}</span>
              </div>
              <div className="yk-card-body">
                <small className="yk-card-catch">{p.catch}</small>
                <h3>{c.name}</h3>
                <p className="yk-card-text">{p.text}</p>
                <dl className="yk-stats">
                  {STATS.map((s) => {
                    const v = s.of(c);
                    return (
                      <div key={s.label} className="yk-stat">
                        <dt>{s.label}</dt>
                        <dd aria-label={`${v} / 5`}>
                          {[1, 2, 3, 4, 5].map((k) => (
                            <i key={k} className={k <= v ? 'on' : ''} />
                          ))}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                <p className="yk-card-tip">💡 {p.tip}</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
