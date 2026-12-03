/**
 * やにかわのセリフ（src/voice/lines.ts）を VOICEVOX で mp3 にする。
 *   1. VOICEVOX エンジンを起動しておく:
 *      cd /Users/sakiyamayuuta/workspace/kyozai-video/engines/voicevox/macos-arm64 && ./run --host 127.0.0.1 --port 50021
 *   2. npm run voice
 * すでにあるセリフは作り直さない（読みや声を変えたものだけ作り直す）。消えたセリフの音声は消す。
 * 声: あんこもん（けだるげ）= 116。名探偵の育てかた・PROMPT MAGIC のやにかわと同じ。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allLines, voiceKey } from '../src/voice/lines.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'public/voice');
const LIST = join(ROOT, 'src/voice/voices.json');
const URL_BASE = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const SPEAKER = 116;
const SPEED = 1.1;

/** 声に出すときだけ読みを直す（画面の文字はそのまま）。理由もコメントで残す */
const READINGS: [RegExp, string][] = [
  [/1万/g, 'いちまん'],
  [/十万/g, 'じゅうまん'],
  [/ヤニかわ/g, 'やにかわ'],
  [/出禁/g, 'できん'],
  [/カジノはね、/g, 'カジノわね、'], // 助詞の「は」が「ハ」と読まれる
  [/〜/g, 'ー'], // VOICEVOX は「〜」を読まずに切る
  [/[「」（）]/g, ''],
];
export function speakable(text: string): string {
  let t = text;
  for (const [re, to] of READINGS) t = t.replace(re, to);
  return t;
}

mkdirSync(OUT, { recursive: true });
const SPOKEN = join(OUT, 'spoken.json');
const spoken: Record<string, string> = existsSync(SPOKEN) ? JSON.parse(readFileSync(SPOKEN, 'utf8')) : {};
const want = new Map(allLines().map((t) => [voiceKey(t), t]));
let made = 0;
for (const [key, text] of want) {
  const mp3 = join(OUT, `${key}.mp3`);
  const how = JSON.stringify([SPEAKER, SPEED, speakable(text)]);
  if (existsSync(mp3) && spoken[key] === how) continue;
  const q = await fetch(`${URL_BASE}/audio_query?speaker=${SPEAKER}&text=${encodeURIComponent(speakable(text))}`, { method: 'POST' });
  if (!q.ok) throw new Error(`audio_query に失敗:「${text}」 ${q.status}（エンジンは起動している？）`);
  const query = await q.json();
  query.speedScale = SPEED;
  query.prePhonemeLength = 0.05;
  query.postPhonemeLength = 0.15;
  const r = await fetch(`${URL_BASE}/synthesis?speaker=${SPEAKER}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query) });
  if (!r.ok) throw new Error(`synthesis に失敗:「${text}」 ${r.status}`);
  const wav = join(OUT, `${key}.wav`);
  writeFileSync(wav, Buffer.from(await r.arrayBuffer()));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '48k', mp3]);
  unlinkSync(wav);
  spoken[key] = how;
  made++;
  // 読みの確認用に、カタカナの読みも出す
  const kana = query.accent_phrases.map((p: { moras: { text: string }[] }) => p.moras.map((m) => m.text).join('')).join('/');
  console.log(`作った:「${text}」→ ${kana}`);
}
for (const f of readdirSync(OUT)) if (f.endsWith('.mp3') && !want.has(f.replace('.mp3', ''))) unlinkSync(join(OUT, f));
for (const k of Object.keys(spoken)) if (!want.has(k)) delete spoken[k];
writeFileSync(SPOKEN, JSON.stringify(spoken, null, 1) + '\n');
writeFileSync(LIST, JSON.stringify([...want.keys()].sort()) + '\n');
console.log(`完了: 新しく ${made} 本 / 全部で ${want.size} 本`);
