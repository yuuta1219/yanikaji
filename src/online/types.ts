/** オンラインのルームで、サーバーとブラウザがやりとりする形 */

export type Phase = 'lobby' | 'bet' | 'race' | 'result';

export type NewsKind = 'info' | 'bet' | 'win' | 'big';
export type News = { id: number; text: string; kind: NewsKind };

export type PlayerRow = { name: string; coins: number; loans: number; me: boolean };

export type RoomState = {
  /** サーバーの時刻（ミリ秒）。ブラウザの時計とのずれを直すのに使う */
  now: number;
  code: string;
  round: number;
  phase: Phase;
  betEnd: number;
  raceStart: number;
  /** 見えている情報（場面と5人の状況）の番号。round が 1 以上のとき */
  setup: { place: number; situations: number[] } | null;
  /** 賭けが締め切られたあとだけ配る（先に配ると、2本吸う子がわかってしまう） */
  seed: number | null;
  /** 5人それぞれに賭けられた合計と人数 */
  pools: number[];
  counts: number[];
  myBets: number[];
  me: { name: string; coins: number; loans: number } | null;
  players: PlayerRow[];
  /** ルームを作った人（レースを始められるのはこの人だけ）。isHost は自分がそうか */
  hostName: string | null;
  isHost: boolean;
  news: News[];
  last: { round: number; winner: number; note: string; odds: number | null; pool: number; mine: { bet: number; back: number } | null } | null;
};

export type RoomAction =
  | { action: 'create'; name: string }
  | { action: 'join'; code: string; name: string }
  | { action: 'start'; code: string; pid: string }
  | { action: 'bet'; code: string; pid: string; i: number; amount: number };

export type JoinResult = { code: string; pid: string };

/** 賭けを受けつける秒。第1レースだけ長め（ルールを読む時間）、2レース目からは短く */
export const BET_SEC = 30;
export const BET_SEC_NEXT = 15;
export const betSec = (round: number) => (round <= 1 ? BET_SEC : BET_SEC_NEXT);
/** 締め切りからレース開始までの秒 */
export const GAP_SEC = 2;
export const ROOM_COINS = 10000;
/** すっからかんになったら貸す枚数。順位はこのぶんを借金として引いて決める */
export const ROOM_LOAN = 10000;
/** 借金を引いた、順位に使う点 */
export const netOf = (p: { coins: number; loans: number }) => p.coins - p.loans * ROOM_LOAN;
