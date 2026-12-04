/**
 * 一服レース。
 * 喫煙所に5人のやにかわが入る。いちばん最後まで残って吸っていた子が勝ち（ヤニかすレース）。
 * 場面（全員共通）と、それぞれの状況（毎回ランダム）を見て、だれが長く吸うか当てる。
 * 基本はみんな2本吸う。たまにヤニクラで途中で帰る子や、話が盛りあがって3本目にいく子がいる。
 *
 * レースはシード（整数1つ）から全部決まる。オンラインでは、サーバーがシードを配り、全員の画面で同じレースが流れる。
 * 時間はすべて「喫煙所の中の秒」。画面では縮めて流す（REAL_WIN_SEC 秒で残りが1人になる）。
 */
import type { Rng } from './rng';

export type CharId = 'normal' | 'wizard' | 'detective' | 'owner' | 'engineer';

export type Char = {
  id: CharId;
  name: string;
  /** ふだんの1本の時間（秒） */
  base: number;
  /** ブレの大きさ */
  spread: number;
  /** 急ぐ場面でどれだけ速くなるか（1 がふつう） */
  haste: number;
  /** 話しこむ場面でどれだけ長くなるか（1 がふつう） */
  chat: number;
  desc: string;
  /** レース中のひとりごと */
  lines: string[];
};

export const CHARS: readonly Char[] = [
  { id: 'normal', name: 'ふつう', base: 318, spread: 0.08, haste: 1, chat: 1, desc: 'いつものやにかわ。いちばん読みやすい', lines: ['ふう……', '（ぼーっ）', 'きょうも、まあまあだね', '（けむりで輪っかを作った）', 'この1本のために生きてる'] },
  { id: 'wizard', name: '魔法使い', base: 302, spread: 0.2, haste: 0.8, chat: 0.8, desc: '火は魔法でつける。ムラが大きい', lines: ['（指先でぽっと火）', '煙で魔法陣、描けるかな', '詠唱より、こっちが落ちつく', '（ローブがけむい）', '火力、ちょっと上げよう'] },
  { id: 'detective', name: '名探偵', base: 312, spread: 0.1, haste: 0.6, chat: 1.5, desc: '考えながら吸う。話しこむと長い', lines: ['……犯人は、この中にいる', 'ふむ、いい灰の落ち方だ', '（虫めがねで灰を見ている）', 'これは、事件だね', 'きみ、昨日の夜どこにいた？'] },
  { id: 'owner', name: 'オーナー', base: 322, spread: 0.07, haste: 0.4, chat: 1.1, desc: '1本を味わう。めったに急がない', lines: ['1本は、ゆっくり味わうものだよ', '（ひげをなでる）', '今月の売り上げ、どうだったかな', '急ぐ人は、損をするよ', 'ぼくの店、禁煙にはしないよ'] },
  { id: 'engineer', name: '夜勤明け', base: 306, spread: 0.18, haste: 1.5, chat: 0.6, desc: '急ぐ場面では速い。たまに寝落ちする', lines: ['……ねむい', 'デプロイ、通ったかな', '（エナドリをひとくち）', 'あと5分だけ……', '朝日がまぶしい'] },
];

export type Place = {
  name: string;
  /** 1 より小さいと急ぐ場面 */
  pace: number;
  /** 0〜1。話しこみやすさ */
  talk: number;
  hint: string;
  /** この場面でみんなが言う一言 */
  lines: string[];
};

export const PLACES: readonly Place[] = [
  { name: 'MTGの5分前', pace: 0.72, talk: 0, hint: 'みんな急ぐ。急がない子が残る', lines: ['やばい、資料まだだ', 'あと3分……', '議題なんだっけ'] },
  { name: '昼休み', pace: 1.12, talk: 0.6, hint: 'のんびり。話しこむ子は長い', lines: ['昼なに食べた？', '午後もがんばろう', '食後の1本は格別'] },
  { name: '定時後', pace: 1.25, talk: 0.8, hint: 'もう帰るだけ。だらだら吸う', lines: ['きょうはもう帰るだけ', '飲みに行く？', 'おつかれ〜'] },
  { name: '本番障害の対応中', pace: 0.7, talk: 0.1, hint: 'ほぼ全員が急ぐ。のんびりな子が残る', lines: ['ログ見なきゃ……', 'Slack 鳴りっぱなし', 'だれがデプロイしたの'] },
  { name: '月曜の朝いち', pace: 1.05, talk: 0.3, hint: 'まだ目が覚めていない', lines: ['週末、早かったね', 'まだ目が開かない', '月曜って毎週来るよね'] },
  { name: '金曜の夕方', pace: 1.18, talk: 0.7, hint: '週末の話で盛りあがる', lines: ['週末なにするの？', 'きょう飲み会あるよ', 'もう仕事しない'] },
  { name: '雪の日の屋外喫煙所', pace: 0.8, talk: 0.1, hint: '寒い。早く戻りたい', lines: ['さむっ', '手がかじかむ', '（ふるえている）'] },
  { name: '忘年会の一次会のあと', pace: 1.1, talk: 1, hint: '酔っている。話が止まらない', lines: ['二次会どこ？', 'さっきの乾杯、よかったね', 'ちょっと飲みすぎた'] },
  { name: '締め切りの前日', pace: 0.85, talk: 0.2, hint: 'そわそわ。少し急ぐ', lines: ['間に合うかな……', '明日の朝が勝負', 'テスト書いてない'] },
];

export type Situation = {
  text: string;
  /** 1本の時間にかける倍率 */
  mul: number;
  /** ブレに足す */
  spread?: number;
  /** 1本目の火がつくまでの秒 */
  delay?: number;
  /** レース中に出す一言 */
  lines?: string[];
  /** 電話で呼ばれる確率（呼ばれたら途中で火を消して出ていく） */
  call?: number;
  /** ヤニクラになりやすさ（足す確率） */
  kura?: number;
  /** 3本目にいきやすさ（足す確率） */
  third?: number;
  /** 吸える本数の上限 */
  max?: number;
};

export const SITUATIONS: readonly Situation[] = [
  { text: '次のMTGで発表がある', mul: 0.82, third: -0.1, lines: ['（資料のことを考えている）'] },
  { text: '上司から「ちょっといい？」とチャットが来た', mul: 0.75, third: -0.1, lines: ['（スマホをちらちら見ている）'] },
  { text: 'ソシャゲのスタミナを消化中', mul: 1.25, lines: ['（周回中）', '（ガチャを引いた）'] },
  { text: '話好きの同僚につかまった', mul: 1.25, spread: 0.1, third: 0.25, lines: ['同僚「でさ〜」', '同僚「あ、そういえばさ」'] },
  { text: 'ライターのガスが切れかけ', mul: 1, delay: 45, lines: ['カチッ……カチッ……', 'やっとついた'] },
  { text: '重いタバコ（12mg）', mul: 1.15, kura: 0.15 },
  { text: '細いスリムタバコ', mul: 0.86 },
  { text: 'さっき吸ったばかり', mul: 0.85, kura: 0.12, lines: ['（なんとなく来ただけ）'] },
  { text: '今日の1本目（空きっ腹）', mul: 1.15, kura: 0.1, lines: ['ふう……'] },
  { text: 'プルリクが通って上機嫌', mul: 0.95, third: 0.1, lines: ['（鼻歌）'] },
  { text: '本番の電話を待っている', mul: 1.05, call: 0.45, lines: ['（スマホを見つめている）'] },
  { text: '考えごとをしている', mul: 1.1, spread: 0.1, lines: ['（遠い目）'] },
  { text: '給料日前、箱に2本しかない', mul: 1.2, max: 2, lines: ['（大事に吸っている）', '3本目は、ない……'] },
  { text: 'トイレに行きたい', mul: 0.8, third: -0.1, lines: ['（そわそわ）'] },
  { text: '外は雨。戻りたくない', mul: 1.15, third: 0.12 },
  { text: '灰皿のいちばん近くを取れた', mul: 0.95 },
  { text: 'とくに何もない', mul: 1 },
  { text: '新しい銘柄を試している', mul: 1.08, lines: ['（パッケージを見ている）'] },
  { text: 'カートンで買ったばかり', mul: 1, third: 0.2, lines: ['（まだいっぱいある）'] },
  { text: '昨日飲みすぎた', mul: 1.08, kura: 0.15, lines: ['……あたまいたい'] },
];

/** 燃え方の折れ線の点。t は喫煙所に入ってからの秒、cig は何本目、left は残り（1→0） */
export type Point = { t: number; cig: number; left: number };

export type Runner = {
  char: Char;
  situation: Situation;
  /** 燃え方の折れ線。最後の点で喫煙所を出る */
  points: Point[];
  /** 喫煙所を出た秒 */
  out: number;
  /** 火をつけた本数 */
  cigs: number;
  /** ヤニクラで帰った */
  kura: boolean;
  /** 電話で途中で出ていった */
  called: boolean;
  /** 起きたハプニング（社長・ヤニクラ・電話のほか） */
  happens: Happen[];
  /** 社長が来ていたあいだ（喫煙所の秒）。来なければ null */
  shacho: { at: number; until: number } | null;
  /** 灰を落とすところ（吸った割合）。最初の位置と間隔 */
  ashFirst: number;
  ashStep: number;
  /** ハプニングが起きていたあいだ（喫煙所の秒）。画面の演出に使う */
  spans: Span[];
  /** 止まっている区間の種類（出てくる順）。寝落ちか火種ポロリか */
  holds: ('sleep' | 'drop')[];
  /** 復活のヤニカス。from に一度脱落して、at（3着が決まった瞬間）によみがえる。ふつうは null */
  revived: { from: number; at: number } | null;
};

export type EventKind = 'light' | 'third' | 'kura' | 'call' | 'sleep' | 'wake' | 'shacho' | 'revive' | Happen;

/**
 * 見えないハプニング（社長のほか）。
 * lighter: ライターが切れて、次の1本に火がつくまで時間がかかる（のびる）
 * drop: 火種がポロッと落ちて、つけなおす（少しのびる）
 * joushi: 上司がのぞいて、いまの1本を急いで吸いきって出る（早く出る）
 * gacha: スマホでガチャを引きはじめて、しばらくほとんど吸わない（のびる）
 */
export type Happen = 'lighter' | 'drop' | 'joushi' | 'gacha';
export const HAPPENS: readonly Happen[] = ['lighter', 'drop', 'joushi', 'gacha'];
/** それぞれのハプニングが1レースで起きる割合 */
export const HAPPEN_RATE: Record<Happen, number> = { lighter: 0.35, drop: 0.35, joushi: 0.3, gacha: 0.35 };
export const HAPPEN_LABEL: Record<Happen, string> = { lighter: 'ライター切れ', drop: '火種ポロリ', joushi: '上司がのぞいた', gacha: 'ガチャ' };

/** 画面で演出するハプニングの種類と、そのあいだ */
export type SpanKind = Happen | 'shacho' | 'kura' | 'call' | 'sleep' | 'revive';
export type Span = { kind: SpanKind; from: number; to: number };

/** ハプニング一覧（賭ける画面に出す）。rate は目安 */
export const HAPPEN_LIST: { kind: SpanKind; icon: string; name: string; what: string; effect: string; rate: string }[] = [
  { kind: 'revive', icon: '🌈', name: '復活のヤニカス', what: '最初に脱落した子が、3着が決まった瞬間によみがえる。止まらず何本でも吸い続ける（だんだん速くなる）', effect: '1着確定', rate: '3レースに1回（かならず）' },
  { kind: 'shacho', icon: '✨', name: '社長が来た', what: '社長が入ってきて話しこむ。「もう1本いいすか？」で、かならず3本目にいく（箱が空なら社長が1本くれる）。出るときも一緒', effect: '3本目確定（かなり有利）', rate: '2回に1回' },
  { kind: 'gacha', icon: '📱', name: 'ガチャ', what: 'スマホでガチャを引きはじめて、タバコを忘れる。神引きか爆死', effect: 'しばらく進まない（有利）', rate: '3回に1回' },
  { kind: 'lighter', icon: '🔥', name: 'ライター切れ', what: '2本目・3本目に火がつかない。となりの人に借りる', effect: '火がつくまで待つ（有利）', rate: '3回に1回' },
  { kind: 'drop', icon: '💥', name: '火種ポロリ', what: '灰を落としたら火種ごと落ちた。つけなおす', effect: '少し止まる（ちょっと有利）', rate: '3回に1回' },
  { kind: 'sleep', icon: '💤', name: '寝落ち', what: '夜勤明けだけ。立ったまま寝る', effect: 'しばらく止まる（有利）', rate: '夜勤明けの5回に1回' },
  { kind: 'joushi', icon: '👀', name: '上司がのぞいた', what: '上司が喫煙所をのぞいた。いまの1本を急いで吸いきって戻る', effect: 'すぐ出ていく（かなり不利）', rate: '3回に1回' },
  { kind: 'kura', icon: '😵', name: 'ヤニクラ', what: 'くらっときて、その場でばたーん。白目で倒れたまま', effect: '途中で脱落（不利）', rate: '状況しだい' },
  { kind: 'call', icon: '📞', name: '電話', what: '呼び出しの電話。火を消して飛び出す', effect: '途中で出ていく（不利）', rate: '状況しだい' },
];

/** ハプニングのあいだのセリフ */
const LIGHTER_LINES = ['カチッ……カチッ……', 'ガス切れてるじゃん……', 'だれか火ある？'];
const DROP_LINES = ['あっつ！', '……つけなおそ'];
const JOUSHI_LINES = ['（やば、上司だ）', '（急げ急げ……）'];
const GACHA_LINES = ['10連いくか', '（あと10連だけ……）', '虹きた！？'];
const KURA_LINES = ['……あれ、くらっとする', '（世界がまわってる）'];
export type RaceEvent = { t: number; who: number; text: string; big?: boolean; kind?: EventKind };

export type Setup = { place: Place; situations: Situation[] };

export type Race = {
  seed: number;
  place: Place;
  runners: Runner[];
  events: RaceEvent[];
  /** 出ていった順（runners の添字）。最後が勝者 */
  order: number[];
  winner: number;
  /** 復活のヤニカスが起きたレースだけ。who がよみがえる子、at が3着の決まった喫煙所の秒 */
  revive: { who: number; at: number } | null;
};

/** 3レースに1回、かならず復活のヤニカスが起きる */
export const REVIVE_EVERY = 3;
export const isReviveRound = (round: number) => round > 0 && round % REVIVE_EVERY === 0;
/** 復活のとき、全員が止まって暗くなりロゴが出ている画面の秒 */
export const REVIVE_FREEZE_SEC = 4.5;
const REVIVE_LINES = ['……まだだ', 'まだ吸える……！', '（ヤニが、ヤニが足りない）', 'ヤニカスは死なない', 'もう1本……もう1本……'];

/** 画面で、勝者が決まる（残りが1人になる）までの秒 */
export const REAL_WIN_SEC = 40;
/** 勝者が決まってから結果を出すまでの秒 */
export const REAL_AFTER_SEC = 8;
/**
 * バランスのつまみ。luck は運のブレの大きさ、info は場面・状況の効き（1 でそのまま、小さいほど効きが弱い）。
 * 5番人気が10%くらい勝つように合わせてある（scripts/ippuku-balance.mts で数える）
 */
export const TUNE = { luck: 2, info: 0.6 };
/** 社長が乱入するレースの割合 */
export const SHACHO_RATE = 0.5;
/** 社長が入ってくるところ（その子が入ってから3本目に火をつけるまでのうち、どのあたりか） */
export const SHACHO_AT: readonly [number, number] = [0.35, 0.85];
/** 社長が来たときの最初のあいさつ */
const SHACHO_HELLO = ['社長「おっ、おつかれさまです〜」', 'やにかわ「おつかれさまです！」'];
/** 社長との会話（2つで1組。順番どおりに出す） */
const SHACHO_TALKS = [
  ['社長「そういえばさ〜」', '社長「あの件やってくれない？」'],
  ['社長「わははははは！」', 'やにかわ「草」'],
  ['社長「最近どう？」', 'やにかわ「ぼちぼちです」'],
];
/** 3本目に火をつける直前のやりとり */
const SHACHO_MORE = ['やにかわ「もう1本いいすか？」', '社長「（うなずく）」'];
/** 箱が空のとき（社長が1本くれる） */
const SHACHO_GIVE = ['やにかわ「もう1本……あ、箱からっぽだ」', '社長「1本あげるよ」'];
/** 会話の1行どうしのあいだ（喫煙所の秒）。画面では2〜3秒くらい */
const TALK_GAP = 50;
/** 基本の本数 */
export const BASE_CIGS = 2;

/** 結果のひとこと（3本目・ヤニクラ・電話・社長でだれが何をしたか） */
export function raceNote(race: Race): string {
  const names = (f: (r: Runner) => boolean) => race.runners.filter(f).map((r) => r.char.name).join('・');
  return [
    names((r) => r.cigs >= 3 && !r.revived) && `3本目: ${names((r) => r.cigs >= 3 && !r.revived)}`,
    names((r) => r.kura) && `ヤニクラ: ${names((r) => r.kura)}`,
    names((r) => r.called) && `電話: ${names((r) => r.called)}`,
    names((r) => !!r.revived) && `🌈 復活のヤニカス: ${names((r) => !!r.revived)}（${race.runners.find((r) => r.revived)?.cigs}本）`,
    names((r) => !!r.shacho) && `社長が来た: ${names((r) => !!r.shacho)}`,
    ...HAPPENS.map((h) => names((r) => r.happens.includes(h)) && `${HAPPEN_LABEL[h]}: ${names((r) => r.happens.includes(h))}`),
  ]
    .filter(Boolean)
    .join(' / ');
}

/** シードから決まる乱数（mulberry32） */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rng: Rng): number {
  const u = Math.max(rng(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

const between = (rng: Rng, a: number, b: number) => a + (b - a) * rng();
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** 見えている情報（場面と状況）を決める */
export function drawSetup(rng: Rng): Setup {
  const place = PLACES[Math.floor(rng() * PLACES.length)];
  const pool = [...SITUATIONS];
  const situations = CHARS.map(() => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return { place, situations };
}

/** 場面と状況から決まる、1本の時間の目安（ブレなし。火がつくまでの秒もこみ） */
export function expected(c: Char, s: Situation, p: Place): number {
  const pace = 1 + (p.pace - 1) * c.haste;
  const talk = 1 + p.talk * 0.18 * c.chat;
  return c.base * Math.pow(pace * talk * s.mul, TUNE.info) + (s.delay ?? 0);
}

/** 3本目にいく確率 */
export function thirdChance(c: Char, s: Situation, p: Place): number {
  if ((s.max ?? 3) < 3) return 0;
  return clamp(0.08 + 0.16 * p.talk * c.chat + (s.third ?? 0) * 0.6, 0, 0.45);
}

/** ヤニクラで帰る確率 */
export function kuraChance(s: Situation): number {
  return 0.125 + (s.kura ?? 0) * 0.8;
}

/** 場面が、その子にどう効くか（性格しだい） */
export function placeEffect(c: Char, p: Place): string {
  const pace = 1 + (p.pace - 1) * c.haste;
  const talk = p.talk * 0.18 * c.chat;
  if (talk >= 0.2) return '話しこみそう';
  if (pace <= 0.75) return 'かなり急ぎそう';
  if (pace <= 0.9) return '少し急ぎそう';
  if (talk >= 0.12) return '少し話しこみそう';
  if (pace >= 1.15) return 'だらだら吸いそう';
  if (pace >= 1.05) return 'のんびり吸いそう';
  return 'いつもどおり';
}

/** 1本を、ムラのある燃え方の折れ線にする（start 秒に火をつけて、dur 秒で吸い終わる） */
function burn(rng: Rng, cig: number, start: number, dur: number, pauses: { at: number; len: number }[] = []): Point[] {
  const n = 5;
  const w = Array.from({ length: n }, () => between(rng, 0.5, 1.6));
  const sum = w.reduce((a, b) => a + b, 0);
  const pts: Point[] = [{ t: start, cig, left: 1 }];
  let t = start;
  const rest = [...pauses].sort((a, b) => a.at - b.at);
  for (let i = 0; i < n; i++) {
    t += (dur * w[i]) / sum;
    const left = Math.max(0, 1 - (i + 1) / n);
    // 止まる時間（寝落ちなど）は、その区間のあとに入れる
    while (rest.length && rest[0].at <= (i + 1) / n) {
      pts.push({ t, cig, left });
      t += rest.shift()!.len;
    }
    pts.push({ t, cig, left });
  }
  return pts;
}

/** 折れ線を、残りが target になったところで切る（途中で火を消して出ていく） */
function cut(pts: Point[], target: number): Point[] {
  const outPts: Point[] = [pts[0]];
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1];
    const b = pts[k];
    if (b.left > target || b.left === a.left) {
      outPts.push(b);
      continue;
    }
    const f = (a.left - target) / (a.left - b.left);
    outPts.push({ t: a.t + (b.t - a.t) * f, cig: a.cig, left: target });
    break;
  }
  return outPts;
}

/** 見えていない部分（ブレ・本数・ヤニクラ・寝落ち・電話）を引いて、レースを走らせる */
export function simulate(setup: Setup, rng: Rng, seed = 0): Race {
  const { place, situations } = setup;
  const events: RaceEvent[] = [];

  // 社長は、2回に1回だれかのところに入ってくる
  const shachoIdx = rng() < SHACHO_RATE ? Math.floor(rng() * CHARS.length) : -1;
  // ほかのハプニングも、それぞれときどきだれかに起きる（上司とガチャは社長のいる子には起きない）
  const who: Partial<Record<Happen, number>> = {};
  for (const h of HAPPENS) {
    if (rng() >= HAPPEN_RATE[h]) continue;
    const i = Math.floor(rng() * CHARS.length);
    if ((h === 'joushi' || h === 'gacha') && i === shachoIdx) continue;
    if (h === 'joushi' && who.gacha === i) continue;
    who[h] = i;
  }

  const runners: Runner[] = CHARS.map((c, i) => {
    const s = situations[i];
    const delay = s.delay ?? 0;
    const one = expected(c, s, place) - delay;
    const spread = c.spread + (s.spread ?? 0);
    // この日の調子（全部の本に効く）
    const tempo = Math.exp(gauss(rng) * spread * TUNE.luck);
    // 社長が来た子は、かならず3本目にいく（箱が空でも社長が1本くれる）
    const boss = i === shachoIdx;
    const cigs = boss ? 3 : Math.min(s.max ?? 3, rng() < Math.min(0.85, thirdChance(c, s, place)) ? 3 : BASE_CIGS);
    // 途中で出ていくかどうか（ヤニクラ・電話）。何本目のどこで出るか。社長といる子は出ていかない
    const kura = !boss && rng() < kuraChance(s);
    const kuraCig = kura ? Math.min(cigs, rng() < 0.35 ? 1 : 2) : 0;
    const kuraAt = between(rng, 0.25, 0.8);
    const called = !boss && !!s.call && rng() < s.call;
    const callCig = called ? 1 + Math.floor(rng() * cigs) : 0;
    const callAt = between(rng, 0.25, 0.8);
    // 夜勤明けは、ときどき寝落ちする
    const sleepCig = c.id === 'engineer' && rng() < 0.22 ? 1 + Math.floor(rng() * cigs) : 0;
    const sleep = { at: between(rng, 0.2, 0.6), len: between(rng, 40, 110) };

    const happens: Happen[] = [];
    const lighterCig = who.lighter === i && !boss && cigs >= 2 ? 2 + Math.floor(rng() * (cigs - 1)) : 0;
    const dropCig = who.drop === i && !boss ? 1 + Math.floor(rng() * cigs) : 0;
    const drop = { at: between(rng, 0.2, 0.7), len: between(rng, 45, 80) };
    /** 止まる区間の種類（出てくる順） */
    const holds: ('sleep' | 'drop')[] = [];

    let stop: { cig: number; at: number; why: 'kura' | 'call' } | null = null;
    if (kura) stop = { cig: kuraCig, at: kuraAt, why: 'kura' };
    if (called && (!stop || callCig < stop.cig || (callCig === stop.cig && callAt < stop.at))) stop = { cig: callCig, at: callAt, why: 'call' };

    const points: Point[] = [];
    let t = delay;
    let lit = 0;
    for (let k = 1; k <= cigs; k++) {
      const dur = one * tempo * Math.exp(gauss(rng) * spread * 0.4) * (k === 3 ? between(rng, 0.75, 1.05) : 1);
      if (lighterCig === k) {
        // カチッ…カチッ…つかない。となりの人に借りる
        const wait = between(rng, 60, 110);
        events.push({ t: t - 3, who: i, text: '🔥 カチッ…カチッ…ライターがつかない！', big: true, kind: 'lighter' });
        LIGHTER_LINES.forEach((text, k) => events.push({ t: t + wait * (0.12 + k * 0.28), who: i, text }));
        t += wait;
        events.push({ t: t - 1, who: i, text: 'ライター借りてついた！ありがとうございます！', big: true, kind: 'lighter' });
        happens.push('lighter');
      }
      const ps: { at: number; len: number; kind: 'sleep' | 'drop' }[] = [];
      if (sleepCig === k) ps.push({ ...sleep, kind: 'sleep' });
      if (dropCig === k) ps.push({ ...drop, kind: 'drop' });
      ps.sort((a, b) => a.at - b.at);
      let pts = burn(rng, k, t, dur, ps);
      lit = k;
      if (k >= 2) events.push({ t, who: i, text: k === 3 ? (boss ? '社長と盛りあがって3本目！' : '話が盛りあがって3本目！') : '2本目に火をつけた', big: k === 3, kind: k === 3 ? 'third' : 'light' });
      if (stop && stop.cig === k) {
        pts = cut(pts, 1 - stop.at);
        points.push(...pts);
        holds.push(...ps.filter((x) => x.at < stop!.at).map((x) => x.kind));
        break;
      }
      holds.push(...ps.map((x) => x.kind));
      points.push(...pts);
      t = pts[pts.length - 1].t + between(rng, 5, 12);
    }
    // ガチャ: しばらくスマホに夢中で、タバコがほとんど進まない
    if (who.gacha === i) {
      const start = points[0].t;
      const end = points[points.length - 1].t;
      const at = start + (end - start) * between(rng, 0.15, 0.7);
      const len = between(rng, 25, 45);
      const slow = 0.3;
      const warp = (x: number) => (x < at ? x : x < at + len ? at + (x - at) / slow : at + len / slow + (x - at - len));
      for (const p of points) p.t = warp(p.t);
      for (const e of events) if (e.who === i) e.t = warp(e.t);
      const lucky = rng() < 0.4;
      events.push({ t: at, who: i, text: '📱 ガチャ引きはじめた', big: true, kind: 'gacha' });
      GACHA_LINES.forEach((text, k) => events.push({ t: at + (len / slow) * (0.18 + k * 0.27), who: i, text }));
      events.push({ t: at + len / slow - 2, who: i, text: lucky ? '神引き！！' : '……爆死した', big: true, kind: 'gacha' });
      happens.push('gacha');
    }
    // 上司がのぞく: いまの1本を急いで吸いきって、すぐ出る（ヤニクラ・電話で出る子には起きない）
    if (who.joushi === i && !stop) {
      const start = points[0].t;
      const end = points[points.length - 1].t;
      const at = start + (end - start) * between(rng, 0.25, 0.75);
      const k = points.findIndex((p) => p.t >= at);
      const cig = points[Math.max(1, k)].cig;
      let last = points.length - 1;
      while (last > 0 && points[last].cig !== cig) last--;
      points.splice(last + 1);
      for (let x = Math.max(1, k); x < points.length; x++) points[x].t = at + (points[x].t - at) * 0.4;
      for (let x = events.length - 1; x >= 0; x--) if (events[x].who === i && events[x].t > at) events.splice(x, 1);
      lit = cig;
      events.push({ t: at, who: i, text: '👀 上司がのぞいた！', big: true, kind: 'joushi' });
      const leave = points[points.length - 1].t;
      JOUSHI_LINES.forEach((text, k) => events.push({ t: at + (leave - at) * (0.22 + k * 0.33), who: i, text }));
      events.push({ t: points[points.length - 1].t - 0.5, who: i, text: 'あわてて戻っていった', big: true, kind: 'joushi' });
      happens.push('joushi');
    }
    // 社長が入ってきて話しこむ（吸う速さはそのまま）。3本目に火をつける前に来て、「もう1本いいすか？」で3本目へ。
    // 社長は帰らず、その子が出るときに一緒に出ていく
    let shacho: Runner['shacho'] = null;
    if (boss) {
      const start = points[0].t;
      const outT = points[points.length - 1].t;
      const third = events.find((e) => e.who === i && e.kind === 'third')!;
      // あいさつ（2行）ともう1本（2行）が、3本目の前に入るように来る
      const room = TALK_GAP * 4.2 + 8;
      const lo = start + (third.t - start) * SHACHO_AT[0];
      const hi = Math.min(start + (third.t - start) * SHACHO_AT[1], third.t - room);
      const at = hi > lo ? between(rng, lo, hi) : Math.max(start + 3, third.t - room);
      shacho = { at, until: outT };
      events.push({ t: at, who: i, text: '✨ 社長が来た！チャンス！', big: true, kind: 'shacho' });
      const lines: { t: number; text: string }[] = [];
      const say = (t: number, pair: string[]) => pair.forEach((text, k) => lines.push({ t: t + k * TALK_GAP, text }));
      const more = (s.max ?? 3) < 3 ? SHACHO_GIVE : SHACHO_MORE;
      if (third.t - at >= room) say(at + 8, SHACHO_HELLO);
      say(Math.max(at + 4, third.t - TALK_GAP * 2.1), more);
      const talks = [...SHACHO_TALKS];
      for (let tt = at + 8 + TALK_GAP * 3; tt + TALK_GAP < outT - 10 && talks.length; tt += TALK_GAP * 3) {
        if (lines.some((l) => Math.abs(l.t - tt) < TALK_GAP * 1.5 || Math.abs(l.t - (tt + TALK_GAP)) < TALK_GAP * 0.9)) continue;
        say(tt, talks.splice(Math.floor(rng() * talks.length), 1)[0]);
      }
      for (const l of lines) events.push({ t: l.t, who: i, text: l.text });
      events.push({ t: outT - 0.5, who: i, text: '社長と楽しく出ていった', big: true, kind: 'shacho' });
    }
    const out = points[points.length - 1].t;
    if (stop?.why === 'kura') {
      const from = Math.max(points[0].t + 5, out - TALK_GAP * 3);
      events.push({ t: from, who: i, text: '😵 ……ヤニクラ', big: true, kind: 'kura' });
      KURA_LINES.forEach((text, k) => events.push({ t: from + (out - from) * (0.3 + k * 0.33), who: i, text }));
      events.push({ t: out - 0.5, who: i, text: 'ばたーん！ その場で倒れた', big: true, kind: 'kura' });
    }
    if (stop?.why === 'call') {
      const from = Math.max(points[0].t + 5, out - TALK_GAP * 2);
      events.push({ t: from, who: i, text: '📞 電話がきた！', big: true, kind: 'call' });
      events.push({ t: from + (out - from) * 0.5, who: i, text: 'はい！すぐ戻ります！' });
      events.push({ t: out - 0.5, who: i, text: '火を消して飛び出した', big: true, kind: 'call' });
    }
    // 上司で吸いきったぶんは、起きなかったことにする
    for (let x = happens.length - 1; x >= 0; x--) if (!events.some((e) => e.who === i && e.kind === happens[x])) happens.splice(x, 1);
    return { char: c, situation: s, points, out, cigs: lit, kura: stop?.why === 'kura', called: stop?.why === 'call', happens, holds, spans: [], shacho, revived: null, ashFirst: between(rng, 0.16, 0.3), ashStep: between(rng, 0.22, 0.3) };
  });

  runners.forEach((r, i) => {
    const start = r.points[0].t;
    const span = r.out - start;
    const firstEnd = r.points.filter((p) => p.cig === 1).at(-1)!.t;
    if (r.situation.delay) {
      events.push({ t: start * 0.4, who: i, text: r.situation.lines?.[0] ?? 'カチッ' });
      events.push({ t: start, who: i, text: r.situation.lines?.[1] ?? '火がついた' });
    } else if (r.situation.lines) {
      r.situation.lines.forEach((text, k) => events.push({ t: start + (firstEnd - start) * between(rng, 0.15 + k * 0.4, 0.4 + k * 0.4), who: i, text }));
    }
    // 止まっている区間: 寝落ちか、火種ポロリ（出てくる順に holds に入っている）
    let h = 0;
    for (let k = 1; k < r.points.length; k++) {
      const a = r.points[k - 1];
      const b = r.points[k];
      if (a.cig === b.cig && a.left === b.left && b.t - a.t > 1) {
        const kind = r.holds[h++] ?? 'sleep';
        if (kind === 'drop') {
          if (!r.happens.includes('drop')) r.happens.push('drop');
          events.push({ t: a.t, who: i, text: '💥 火種がポロッと落ちた！', big: true, kind: 'drop' });
          DROP_LINES.forEach((text, k) => events.push({ t: a.t + (b.t - a.t) * (0.3 + k * 0.35), who: i, text }));
          events.push({ t: b.t, who: i, text: 'つけなおした', big: true, kind: 'drop' });
        } else {
          events.push({ t: a.t, who: i, text: '💤 ……寝落ちした', big: true, kind: 'sleep' });
          events.push({ t: a.t + (b.t - a.t) * 0.5, who: i, text: '（すやぁ……）' });
          events.push({ t: b.t, who: i, text: 'はっ！起きた', big: true, kind: 'wake' });
        }
      }
    }
    r.spans = spansOf(events, i, r);
    // ひとりごと・場面の一言（話しこむ場面ほど多い）
    const talky = Math.round(3 + place.talk * 3 + (r.char.chat > 1.2 ? 1 : 0) + r.cigs - 2);
    const pool = [...r.char.lines, ...place.lines];
    const busy = events.filter((e) => e.who === i).map((e) => e.t);
    for (let k = 0; k < talky && pool.length; k++) {
      const at = start + span * (0.04 + (0.9 * (k + rng())) / talky);
      if (busy.some((b) => Math.abs(b - at) < span * 0.05)) continue;
      if (r.spans.some((x) => at > x.from - 8 && at < x.to + 5)) continue;
      events.push({ t: at, who: i, text: pool.splice(Math.floor(rng() * pool.length), 1)[0] });
    }
  });

  const order = runners.map((r, i) => ({ i, out: r.out })).sort((a, b) => a.out - b.out).map((x) => x.i);
  events.sort((a, b) => a.t - b.t);
  return { seed, place, runners, events, order, winner: order[order.length - 1], revive: null };
}

/**
 * 復活のヤニカス。最初に脱落した子が、3着が決まった瞬間（残り2人になったとき）によみがえり、
 * 止まらず何本でも吸い続けて（だんだん速くなる）、かならず最後まで残る。
 */
function applyRevive(race: Race): Race {
  const rng = seeded((race.seed ^ 0x9e3779b9) >>> 0);
  const [who, , third] = race.order;
  const r = race.runners[who];
  const at = race.runners[third].out;
  const lastOther = Math.max(...race.order.slice(3).map((i) => race.runners[i].out));
  // 画面の1秒が喫煙所の何秒か（決着は残りの2人のうち長いほうが出ていくとき）
  const rate = lastOther / (REAL_WIN_SEC - REVIVE_FREEZE_SEC);
  const end = lastOther + rate * 1.5;
  const from = r.out;
  const events = race.events.filter((e) => !(e.who === who && e.t > from));
  events.push({ t: at, who, text: '🌈 復活のヤニカス！！', big: true, kind: 'revive' });
  const lines = [...REVIVE_LINES];
  // よみがえった瞬間に次の1本へ。1本ごとに速くなって、決着まで何本でも火をつける（少なくとも10本目まで）
  const start = at + rate * 0.3;
  const win = (end - start) / rate; // 吸っていられる画面の秒
  const gap = 0.1;
  let ds: number[] = [];
  for (let real = 1.6, sum = 0; sum < win; real = Math.max(0.4, real * 0.88)) {
    ds.push(real);
    sum += real + gap;
  }
  if (r.cigs + ds.length < 10) ds = Array.from({ length: 10 - r.cigs }, () => 1);
  const total = ds.reduce((x, y) => x + y + gap, 0);
  ds = ds.map((d) => (d * win) / total);
  let t = start;
  let k = r.cigs;
  for (const d of ds) {
    k++;
    const dur = Math.max(1, rate * d);
    const pts = burn(rng, k, t, dur);
    r.points.push(...pts);
    const big = k % 5 === 0;
    events.push({ t, who, text: big ? `🌈 ${k}本目！！ 止まらない！` : `${k}本目！`, big, kind: big ? 'revive' : 'light' });
    if (lines.length && k % 3 === 1) events.push({ t: t + dur * 0.5, who, text: lines.splice(Math.floor(rng() * lines.length), 1)[0] });
    t = pts[pts.length - 1].t + (rate * gap * win) / total;
  }
  r.out = r.points[r.points.length - 1].t;
  r.cigs = k;
  r.revived = { from, at };
  r.spans = [...r.spans.filter((x) => x.to <= from), { kind: 'revive', from: at, to: r.out }];
  events.sort((a, b) => a.t - b.t);
  const order = [...race.order.slice(1), who];
  return { ...race, events, order, winner: who, revive: { who, at } };
}

/** 起きた順のイベントから、ハプニングのあいだを組み立てる（始まりと終わりの大きいイベントを組にする） */
function spansOf(events: RaceEvent[], i: number, r: Runner): Span[] {
  const mine = events.filter((e) => e.who === i && e.big).sort((a, b) => a.t - b.t);
  const out: Span[] = [];
  if (r.shacho) out.push({ kind: 'shacho', from: r.shacho.at, to: r.shacho.until });
  for (const kind of ['lighter', 'drop', 'joushi', 'gacha', 'kura', 'call'] as const) {
    const xs = mine.filter((e) => e.kind === kind);
    if (kind === 'joushi' || kind === 'gacha' || kind === 'kura' || kind === 'call') {
      if (xs.length >= 2) out.push({ kind, from: xs[0].t, to: xs[xs.length - 1].t });
    } else for (let k = 0; k + 1 < xs.length; k += 2) out.push({ kind, from: xs[k].t, to: xs[k + 1].t });
  }
  const sleeps = mine.filter((e) => e.kind === 'sleep');
  const wakes = mine.filter((e) => e.kind === 'wake');
  sleeps.forEach((e, k) => wakes[k] && out.push({ kind: 'sleep', from: e.t, to: wakes[k].t }));
  return out.sort((a, b) => a.from - b.from);
}

/** revive が true なら、復活のヤニカスが起きる（3レースに1回） */
export function makeRace(seed: number, revive = false): Race {
  const rng = seeded(seed);
  const race = simulate(drawSetup(rng), rng, seed);
  return revive ? applyRevive(race) : race;
}

/** 見えている情報だけで、それぞれが勝つ確率を見積もる（何回も走らせて数える） */
export function winChances(setup: Setup, n = 2000, seed = 1): number[] {
  const rng = seeded(seed);
  const wins = CHARS.map(() => 0);
  for (let k = 0; k < n; k++) wins[simulate(setup, rng).winner]++;
  return wins.map((w) => w / n);
}

/** 店の取り分 */
export const HOUSE = 0.1;

/** 確率から固定オッズ（1人で遊ぶとき）。賭け金こみで何倍戻るか */
export function fixedOdds(p: number): number {
  const o = (1 - HOUSE) / Math.max(p, 0.01);
  return Math.min(50, Math.max(1.1, Math.floor(o * 10) / 10));
}

/** オンラインの目安の勝率（サーバーとブラウザで同じ数字になるよう、回数とシードを決めておく） */
export function guideChances(setup: Setup): number[] {
  return winChances(setup, 1500, 7);
}

/** みんなの賭け方で、目安オッズをどこまで上下させるか */
export const CROWD_MIN = 0.5;
export const CROWD_MAX = 1.5;

/**
 * オンラインのオッズ。目安オッズ（勝率から決まる）に、みんなの賭け方を少しだけ混ぜる。
 * 勝率のわりに賭けが集まっている子は下がり（最低 0.5倍）、人気がない子は上がる（最高 1.5倍）。
 * 全員が同じ子に賭けても、当たれば目安の半分は戻る。
 */
export function crowdOdds(chances: readonly number[], pools: readonly number[]): number[] {
  const total = pools.reduce((a, b) => a + b, 0);
  return chances.map((p, i) => {
    const guide = fixedOdds(p);
    if (total <= 0) return guide;
    const share = pools[i] / total;
    const crowd = share > 0 ? Math.min(CROWD_MAX, Math.max(CROWD_MIN, Math.sqrt(Math.max(p, 0.01) / share))) : CROWD_MAX;
    return Math.max(1.1, Math.floor(guide * crowd * 10) / 10);
  });
}

/** 画面の時間（秒）→ 喫煙所の時間（秒） */
export function worldTime(race: Race, realSec: number): number {
  if (!race.revive) return (realSec * decidedAt(race)) / REAL_WIN_SEC;
  // 復活のヤニカス: 3着が決まった瞬間に、喫煙所の時間を止める（全員が止まってロゴが出る）
  const rate = decidedAt(race) / (REAL_WIN_SEC - REVIVE_FREEZE_SEC);
  const stopAt = race.revive.at / rate;
  if (realSec < stopAt) return realSec * rate;
  if (realSec < stopAt + REVIVE_FREEZE_SEC) return race.revive.at;
  return (realSec - REVIVE_FREEZE_SEC) * rate;
}

/** 復活のヤニカスで時間が止まる画面の秒（起きないレースは null） */
export function reviveRealAt(race: Race): number | null {
  if (!race.revive) return null;
  return (race.revive.at * (REAL_WIN_SEC - REVIVE_FREEZE_SEC)) / decidedAt(race);
}

/** 勝者が決まる（2番目に長い子が出ていく）喫煙所の秒 */
export function decidedAt(race: Race): number {
  return race.runners[race.order[race.order.length - 2]].out;
}

/** その時点の様子。ash は先についている灰の長さ（吸った割合）、flicks は灰を落とした回数 */
export function stateAt(r: Runner, t: number): { cig: number; left: number; lit: boolean; out: boolean; ash: number; flicks: number } {
  const base = rawState(r, t);
  const burned = 1 - base.left;
  let last = 0;
  let flicks = 0;
  for (let x = r.ashFirst; x <= burned; x += r.ashStep) {
    last = x;
    flicks++;
  }
  return { ...base, ash: base.lit || !base.out ? burned - last : 0, flicks: flicks + base.cig * 100 };
}

function rawState(r: Runner, t: number): { cig: number; left: number; lit: boolean; out: boolean } {
  // 復活のヤニカス: 一度脱落してからよみがえるまでは、出ていった（倒れた）まま
  if (r.revived && t >= r.revived.from && t < r.revived.at) {
    const last = [...r.points].reverse().find((p) => p.t <= r.revived!.from) ?? r.points[0];
    return { cig: last.cig, left: last.left, lit: false, out: true };
  }
  if (t >= r.out) return { cig: r.points[r.points.length - 1].cig, left: r.points[r.points.length - 1].left, lit: false, out: true };
  const p = r.points;
  if (t < p[0].t) return { cig: 1, left: 1, lit: false, out: false };
  for (let k = 1; k < p.length; k++) {
    const a = p[k - 1];
    const b = p[k];
    if (t < b.t) {
      if (a.cig !== b.cig) return { cig: b.cig, left: 1, lit: false, out: false };
      const f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
      return { cig: a.cig, left: a.left + (b.left - a.left) * f, lit: true, out: false };
    }
  }
  return { cig: p[p.length - 1].cig, left: 0, lit: false, out: true };
}

/** 秒を「4:32」に */
export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
