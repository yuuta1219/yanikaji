import { BET_SEC, BET_SEC_NEXT, ROOM_COINS, ROOM_LOAN } from '../../online/types';
import { fmt } from '../common';

/** タイトル画面の「遊び方」。数字は設定値から出す */
const STEPS: { icon: string; title: string; text: string }[] = [
  {
    icon: '🚪',
    title: 'ルームを作る',
    text: '「みんなで遊ぶ」から名前を入れて「ルームを作る」。4文字のルーム番号を伝えるか、📤 で URL を送ればみんなが入れる。',
  },
  {
    icon: '🏁',
    title: 'レースを始める',
    text: 'そろったら、ルームを作った人が「レースを始める」を押す（始められるのはその人だけ）。今回の場面と、5人それぞれの状況が出る。',
  },
  {
    icon: '🪙',
    title: '賭ける',
    text: `チップを選んで、勝つと思う子をタップ。何人に何枚賭けてもいい。受付は第1レースだけ ${BET_SEC}秒、2レース目からは ${BET_SEC_NEXT}秒。`,
  },
  {
    icon: '🚬',
    title: 'レースを見る',
    text: '喫煙所カメラで5人の一服を見守る。出ていった子から順に着順が決まり、最後まで残って吸っていた子が1着。',
  },
  {
    icon: '💰',
    title: '払い戻し',
    text: '1着の子に賭けていたら、賭けた枚数 × オッズが戻ってくる。オッズはみんなの賭け方で少し動く（人が集まった子は下がる）。',
  },
  {
    icon: '👑',
    title: '王者を決める',
    text: `全員 ${fmt(ROOM_COINS)}枚から。すっからかんになると ${fmt(ROOM_LOAN)}枚借りられるけど、順位は「コイン − 借金」。何レースかやって、いちばん上が最強ヤニカス王者。`,
  },
];

const TIPS = [
  '場面カードを見る。急ぐ場面か、話がはずむ場面かで、強い子が変わる',
  '5人の「状況」も見る。重いタバコ、飲みすぎ、カートンで買ったばかり……で吸い方が変わる',
  '人気が集まりすぎた子はオッズが下がる。あえて人気のない子を狙うのもあり',
  'レース中は、思わぬことが起きるかも……？',
];

export function HowTo() {
  return (
    <section className="yk-guide yk-howto" id="howto">
      <p className="kicker">HOW TO PLAY</p>
      <h2>遊び方</h2>
      <p className="yk-guide-lead">スマホで集まって、喫煙所のやにかわ5人のうち、だれが最後まで吸っているかを賭けるゲーム。本物のお金は使わない。</p>
      <ol className="yk-steps">
        {STEPS.map((s, i) => (
          <li key={s.title} className="yk-step">
            <span className="yk-step-no">{i + 1}</span>
            <span className="yk-step-icon" aria-hidden>{s.icon}</span>
            <b>{s.title}</b>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
      <div className="yk-tips">
        <h3>勝つためのコツ</h3>
        <ul>
          {TIPS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="yk-tips-solo">ひとりで試したいときは「ひとりで練習」。オッズは固定で、ルームのコインとは別。</p>
      </div>
    </section>
  );
}
