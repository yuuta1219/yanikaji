import { c } from '../src/game/cards';
import { bacPayout, bankerDraws, playRound, total } from '../src/game/baccarat';
import { deal, draw, evaluate } from '../src/game/poker';
import { RED, WHEEL, multiplier, payout } from '../src/game/roulette';
import { slotMultiplier, theoreticalRtp } from '../src/game/slots';
import { seqRng } from '../src/game/rng';

const hand = (s: string) => s.split(' ').map(c);

describe('ルーレット', () => {
  it('ホイールは 0〜36 を1回ずつ', () => {
    expect([...WHEEL].sort((a, b) => a - b)).toEqual([...Array(37).keys()]);
    expect(RED.size).toBe(18);
  });
  it('1点賭けは36倍、赤は2倍、0 では外側は負け', () => {
    expect(payout({ 'n:17': 10 }, 17)).toBe(360);
    expect(payout({ red: 100 }, 1)).toBe(200);
    expect(payout({ red: 100, black: 100, odd: 100 }, 0)).toBe(0);
    expect(payout({ 'n:0': 10 }, 0)).toBe(360);
  });
  it('ダースと列', () => {
    expect(multiplier('d2', 13)).toBe(3);
    expect(multiplier('d2', 25)).toBe(0);
    expect(multiplier('c1', 34)).toBe(3);
    expect(multiplier('c3', 36)).toBe(3);
  });
  it('どの賭けも期待値は 36/37', () => {
    for (const k of ['red', 'odd', 'low', 'd1', 'c2', 'n:5']) {
      const ev = WHEEL.reduce<number>((s, n) => s + multiplier(k, n), 0) / 37;
      expect(ev).toBeCloseTo(36 / 37, 10);
    }
  });
});

describe('スロット', () => {
  it('払い戻し率は 90〜100%', () => {
    const rtp = theoreticalRtp();
    expect(rtp).toBeGreaterThan(0.9);
    expect(rtp).toBeLessThan(1);
  });
  it('役', () => {
    expect(slotMultiplier(['yani', 'yani', 'yani'])).toBe(500);
    expect(slotMultiplier(['cherry', 'cherry', 'bell'])).toBe(2);
    expect(slotMultiplier(['cherry', 'bell', 'bell'])).toBe(1);
    expect(slotMultiplier(['bell', 'cherry', 'cherry'])).toBe(0);
  });
});

describe('ポーカーの役', () => {
  it.each([
    ['10S JS QS KS AS', 'royal'],
    ['9H 10H JH QH KH', 'straightFlush'],
    ['AS 2S 3S 4S 5S', 'straightFlush'],
    ['7S 7H 7D 7C 2S', 'four'],
    ['3S 3H 3D 9C 9S', 'fullHouse'],
    ['2D 7D 9D JD KD', 'flush'],
    ['AS 2D 3C 4H 5S', 'straight'],
    ['10S JD QC KH AS', 'straight'],
    ['QS KD AC 2H 3S', 'none'],
    ['8S 8H 8D KC 2S', 'three'],
    ['4S 4H 9D 9C AS', 'twoPair'],
    ['JS JH 2D 5C 9S', 'jacks'],
    ['10S 10H 2D 5C 9S', 'none'],
  ])('%s → %s', (h, want) => {
    expect(evaluate(hand(h))).toBe(want);
  });
  it('残したカードはそのまま、ほかは山から', () => {
    const r = deal(seqRng([0.1, 0.5, 0.9, 0.3, 0.7]));
    const after = draw(r, [true, false, true, false, false]);
    expect(after[0]).toBe(r.hand[0]);
    expect(after[2]).toBe(r.hand[2]);
    expect(after[1]).toBe(r.deck[0]);
    expect(after[3]).toBe(r.deck[1]);
    expect(after[4]).toBe(r.deck[2]);
  });
});

describe('バカラ', () => {
  it('点数は下1桁、絵札と10は0', () => {
    expect(total(hand('KS 9H'))).toBe(9);
    expect(total(hand('7S 8H'))).toBe(5);
    expect(total(hand('AS 10H'))).toBe(1);
  });
  it('ナチュラルなら3枚目を引かない', () => {
    // 配る順 P B P B: P = 9,K（9）、B = 3,2（5）
    const r = playRound(hand('9S 3H KD 2C 5S 5H'));
    expect(r.player).toHaveLength(2);
    expect(r.banker).toHaveLength(2);
    expect(r.winner).toBe('player');
  });
  it('プレイヤー5以下で引く、バンカーは表どおり', () => {
    // P = 2,3（5）→ 引く 4 → 9。B = 10,3（3）、プレイヤーの3枚目が4なので引く 5 → 8
    const r = playRound(hand('2S 10H 3D 3C 4S 5H'));
    expect(r.player).toHaveLength(3);
    expect(r.banker).toHaveLength(3);
    expect(r.winner).toBe('player');
    expect(bankerDraws(3, c('8S'))).toBe(false);
    expect(bankerDraws(6, c('6S'))).toBe(true);
    expect(bankerDraws(6, undefined)).toBe(false);
  });
  it('払い戻し', () => {
    expect(bacPayout({ player: 100 }, 'player')).toBe(200);
    expect(bacPayout({ banker: 100 }, 'banker')).toBe(195);
    expect(bacPayout({ player: 100, banker: 50, tie: 10 }, 'tie')).toBe(240);
    expect(bacPayout({ player: 100, tie: 10 }, 'banker')).toBe(0);
  });
});
