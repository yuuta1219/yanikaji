import { CHARS, HAPPENS, REAL_WIN_SEC, REVIVE_FREEZE_SEC, decidedAt, isReviveRound, reviveRealAt, worldTime, crowdOdds, drawSetup, fixedOdds, makeRace, seeded, stateAt, winChances } from '../src/game/ippuku';

describe('一服レース', () => {
  it('同じシードなら同じレース', () => {
    const a = makeRace(12345);
    const b = makeRace(12345);
    expect(a.order).toEqual(b.order);
    expect(a.runners.map((r) => r.out)).toEqual(b.runners.map((r) => r.out));
  });

  it('最後まで残っていた子が勝ち。基本2本、たまに3本目・ヤニクラ', () => {
    let third = 0;
    let kura = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const r = makeRace(seed);
      const last = Math.max(...r.runners.map((x) => x.out));
      expect(r.runners[r.winner].out).toBe(last);
      expect(r.order.at(-1)).toBe(r.winner);
      for (const x of r.runners) {
        expect(x.cigs).toBeGreaterThanOrEqual(1);
        if (!x.shacho) expect(x.cigs).toBeLessThanOrEqual(x.situation.max ?? 3);
        // 途中で出ていかなければ、少なくとも2本吸う
        if (!x.kura && !x.called && !x.happens.includes('joushi')) expect(x.cigs).toBeGreaterThanOrEqual(Math.min(2, x.situation.max ?? 3));
      }
      if (r.runners.some((x) => x.cigs === 3)) third++;
      if (r.runners.some((x) => x.kura)) kura++;
    }
    expect(third / 400).toBeGreaterThan(0.2);
    // ヤニクラは2回に1回くらい、だれかに起きる
    expect(kura / 400).toBeGreaterThan(0.4);
    expect(kura / 400).toBeLessThan(0.6);
  });

  it('社長は2回に1回、1人のところに来て、帰らない。来た子はかならず3本目にいく', () => {
    let visits = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const r = makeRace(seed);
      const v = r.runners.map((x, i) => ({ x, i })).filter(({ x }) => x.shacho);
      expect(v.length).toBeLessThanOrEqual(1);
      if (!v.length) continue;
      visits++;
      const { x, i } = v[0];
      const { at, until } = x.shacho!;
      expect(at).toBeLessThan(until);
      expect(until).toBe(x.out); // 社長は帰らない。その子と一緒に出ていく
      expect(x.cigs).toBe(3);
      expect(x.kura || x.called).toBe(false);
      // 社長が来てから3本目に火をつける。その前に「もう1本」のやりとりがある
      const third = r.events.find((e) => e.who === i && e.kind === 'third')!;
      expect(third.t).toBeGreaterThan(at);
      const more = r.events.find((e) => e.who === i && /もう1本/.test(e.text))!;
      expect(more.t).toBeGreaterThan(at);
      expect(more.t).toBeLessThan(third.t);
    }
    expect(visits / 400).toBeGreaterThan(0.4);
    expect(visits / 400).toBeLessThan(0.6);
  });

  it('ハプニング（ライター切れ・火種ポロリ・上司・ガチャ）がそれぞれときどき起きる', () => {
    const n = Object.fromEntries(HAPPENS.map((h) => [h, 0])) as Record<string, number>;
    let any = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const r = makeRace(seed);
      const hs = r.runners.flatMap((x) => x.happens);
      if (hs.length || r.runners.some((x) => x.shacho)) any++;
      for (const h of new Set(hs)) n[h]++;
      for (const x of r.runners) for (const h of x.happens) expect(r.events.some((e) => e.kind === h && r.runners[e.who] === x)).toBe(true);
      // 上司がのぞいた子は、その1本で出ていく（あとから火をつけない）
      for (const [i, x] of r.runners.entries()) {
        if (!x.happens.includes('joushi')) continue;
        const seen = r.events.find((e) => e.who === i && e.kind === 'joushi')!.t;
        expect(r.events.some((e) => e.who === i && (e.kind === 'light' || e.kind === 'third') && e.t > seen)).toBe(false);
      }
    }
    for (const h of HAPPENS) expect(n[h] / 600).toBeGreaterThan(0.15);
    expect(any / 600).toBeGreaterThan(0.85);
  });

  it('復活のヤニカス: 3レースに1回。最初に脱落した子が、3着が決まった瞬間によみがえって何本も吸い、かならず1着', () => {
    expect([1, 2, 3, 4, 5, 6].map(isReviveRound)).toEqual([false, false, true, false, false, true]);
    const cigs: number[] = [];
    for (let seed = 1; seed <= 300; seed++) {
      const plain = makeRace(seed);
      const r = makeRace(seed, true);
      const who = plain.order[0];
      const third = plain.runners[plain.order[2]].out;
      expect(r.winner).toBe(who);
      expect(r.revive).toEqual({ who, at: third });
      expect(r.order).toEqual([...plain.order.slice(1), who]);
      const x = r.runners[who];
      expect(x.cigs).toBeGreaterThanOrEqual(10);
      cigs.push(x.cigs);
      expect(x.out).toBeGreaterThan(Math.max(...r.runners.filter((_, i) => i !== who).map((y) => y.out)));
      // 脱落してからよみがえるまでは出ていったまま、よみがえったら吸っている
      expect(stateAt(x, (plain.runners[who].out + third) / 2).out).toBe(true);
      expect(stateAt(x, third + 1).out).toBe(false);
      // 3着が決まった瞬間に時間が止まり、止まっている分を足しても決着は40秒
      const at = reviveRealAt(r)!;
      expect(worldTime(r, at + 0.01)).toBeCloseTo(third, 6);
      expect(worldTime(r, at + REVIVE_FREEZE_SEC - 0.01)).toBeCloseTo(third, 6);
      expect(worldTime(r, REAL_WIN_SEC)).toBeCloseTo(decidedAt(r), 6);
      // ほかの子は変わらない
      for (const [i, y] of r.runners.entries()) if (i !== who) expect(y.out).toBe(plain.runners[i].out);
    }
  });

  it('5人とも、それなりに勝つ', () => {
    const wins = CHARS.map(() => 0);
    for (let seed = 1; seed <= 3000; seed++) wins[makeRace(seed).winner]++;
    for (const w of wins) {
      expect(w / 3000).toBeGreaterThan(0.12);
      expect(w / 3000).toBeLessThan(0.3);
    }
  });

  it('燃え方: 入った直後は1本目が残っていて、出たあとは out', () => {
    const r = makeRace(7);
    const x = r.runners[0];
    expect(stateAt(x, 0).left).toBe(1);
    expect(stateAt(x, x.out + 1).out).toBe(true);
    // 残りは増えない（同じタバコのあいだ）
    let last = 1;
    for (let t = 0; t < x.out; t += 3) {
      const s = stateAt(x, t);
      if (s.cig === 1) {
        expect(s.left).toBeLessThanOrEqual(last + 1e-9);
        last = s.left;
      }
    }
  });

  it('見積もった勝率は合計1、オッズは店の取り分ぶん低い', () => {
    const p = winChances(drawSetup(seeded(99)), 500);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(fixedOdds(0.5)).toBe(1.8);
    expect(fixedOdds(0.001)).toBe(50);
    // 賭けがなければ目安どおり。全員が大穴に賭けても半分は残る。だれも賭けていない子は 1.5倍
    const ch = [0.5, 0.3, 0.15, 0.04, 0.01];
    expect(crowdOdds(ch, [0, 0, 0, 0, 0])).toEqual(ch.map(fixedOdds));
    const all = crowdOdds(ch, [0, 0, 0, 0, 1000]);
    expect(all[4]).toBe(25);
    expect(all[0]).toBe(2.7);
    // 勝率どおりに賭けが集まれば、目安どおり
    expect(crowdOdds(ch, ch.map((p) => p * 10000))).toEqual(ch.map(fixedOdds));
  });
});
