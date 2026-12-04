import { act, getState } from '../server/room';
import { memoryStore } from '../server/store';
import { crowdOdds, drawSetup, guideChances, makeRace, seeded } from '../src/game/ippuku';
import { BET_SEC, BET_SEC_NEXT, ROOM_COINS, ROOM_LOAN } from '../src/online/types';

const T0 = 1_700_000_000_000;

async function setup() {
  const store = memoryStore();
  const a = (await act(store, { action: 'create', name: 'ほすと' }, T0)) as { code: string; pid: string };
  const b = (await act(store, { action: 'join', code: a.code.toLowerCase(), name: 'ほすと' }, T0)) as { code: string; pid: string };
  return { store, code: a.code, a: a.pid, b: b.pid };
}

describe('ルーム', () => {
  it('作って入ると、全員1万枚。同じ名前には番号がつく', async () => {
    const { store, code, a } = await setup();
    const s = await getState(store, code, a, T0);
    expect(s.phase).toBe('lobby');
    expect(s.players.map((p) => p.name).sort()).toEqual(['ほすと', 'ほすと2']);
    expect(s.me?.coins).toBe(ROOM_COINS);
  });

  it('賭け → レース → 払い戻しが1回だけ。シードは締め切りまで配らない', async () => {
    const { store, code, a, b } = await setup();
    await act(store, { action: 'start', code, pid: a }, T0);
    await act(store, { action: 'start', code, pid: a }, T0 + 10); // もう1回押しても、2回始まらない
    // レースを始められるのは、ルームを作った人だけ
    await expect(act(store, { action: 'start', code, pid: b }, T0 + 20)).rejects.toThrow('ルームを作った人だけ');
    expect((await getState(store, code, a, T0 + 30)).isHost).toBe(true);
    const sb0 = await getState(store, code, b, T0 + 30);
    expect(sb0.isHost).toBe(false);
    expect(sb0.hostName).toBe('ほすと');
    let s = await getState(store, code, a, T0 + 1000);
    expect(s.round).toBe(1);
    expect(s.phase).toBe('bet');
    expect(s.seed).toBeNull();
    expect(s.setup?.situations).toHaveLength(5);

    // a は全員に1000ずつ、b は1番にだけ2000
    for (let i = 0; i < 5; i++) await act(store, { action: 'bet', code, pid: a, i, amount: 1000 }, T0 + 2000);
    await act(store, { action: 'bet', code, pid: b, i: 1, amount: 2000 }, T0 + 2000);
    await expect(act(store, { action: 'bet', code, pid: b, i: 0, amount: 999999 }, T0 + 2000)).rejects.toThrow('コインが足りない');
    s = await getState(store, code, a, T0 + 3000);
    expect(s.pools).toEqual([1000, 3000, 1000, 1000, 1000]);
    expect(s.counts).toEqual([1, 2, 1, 1, 1]);
    expect(s.me?.coins).toBe(ROOM_COINS - 5000);

    await expect(act(store, { action: 'bet', code, pid: a, i: 0, amount: 10 }, T0 + BET_SEC * 1000 + 1)).rejects.toThrow('いまは賭けられない');
    s = await getState(store, code, a, T0 + BET_SEC * 1000 + 1);
    expect(s.phase).toBe('race');
    expect(s.seed).not.toBeNull();

    const end = T0 + 120_000;
    const winner = makeRace(s.seed!).winner;
    const sa = await getState(store, code, a, end);
    const sb = await getState(store, code, b, end); // 2回読んでも、払い戻しは1回
    expect(sa.phase).toBe('result');
    expect(sa.last?.winner).toBe(winner);
    const odds = crowdOdds(guideChances(drawSetup(seeded(s.seed!))), [1000, 3000, 1000, 1000, 1000])[winner];
    expect(sa.last?.odds).toBe(odds);
    expect(sa.me?.coins).toBe(ROOM_COINS - 5000 + Math.floor(1000 * odds));
    expect(sb.me?.coins).toBe(ROOM_COINS - 2000 + (winner === 1 ? Math.floor(2000 * odds) : 0));
    expect(sb.last?.mine?.bet).toBe(2000);
    expect(sa.news[0].text).toContain('最後まで吸っていたのは');

    // 次のレースで賭けはリセット
    await act(store, { action: 'start', code, pid: a }, end + 1000);
    const s2 = await getState(store, code, a, end + 2000);
    expect(s2.round).toBe(2);
    expect(s2.pools).toEqual([0, 0, 0, 0, 0]);
    // 受付は第1レースだけ30秒、2レース目からは15秒
    expect(BET_SEC).toBe(30);
    expect(BET_SEC_NEXT).toBe(15);
    expect(s2.betEnd - (end + 1000)).toBe(BET_SEC_NEXT * 1000);
  });

  it('すっからかんになると1万枚借りる。順位は借金を引いた点で決まる', async () => {
    const { store, code, a, b } = await setup();
    await act(store, { action: 'start', code, pid: a }, T0);
    // テストなので、ルームの中身からシードをのぞいて、はずれる子を選ぶ
    const meta = JSON.parse((await store.hgetall(`yanikaji:room:${code}`)).meta);
    const lose = (makeRace(meta.seed).winner + 1) % 5;
    await act(store, { action: 'bet', code, pid: a, i: lose, amount: ROOM_COINS }, T0 + 1000);
    const s = await getState(store, code, b, T0 + 120_000);
    const pa = s.players.find((p) => !p.me)!;
    expect(pa.loans).toBe(1);
    expect(pa.coins).toBe(ROOM_LOAN);
    // a はコイン 10000 だけど借金 10000 で 0点。b は 10000点で1位
    expect(s.players[0].me).toBe(true);
    expect(s.news.some((n) => n.text.includes('借金 10,000枚'))).toBe(true);
  });

  it('知らないルーム・入っていない人ははじく', async () => {
    const { store, code } = await setup();
    await expect(getState(store, 'ZZZZ', null, T0)).rejects.toThrow('見つからない');
    await expect(act(store, { action: 'start', code, pid: 'nobody' }, T0)).rejects.toThrow('入っていない');
  });
});
