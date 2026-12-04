/**
 * 画面のスクショを撮る（先に scripts/chrome.sh でヘッドレス Chrome を起動しておく）。
 *   node scripts/shot.mjs <URL> <保存先.png> <幅> <高さ> [待つms=3000] [ページで実行するJS]
 * 例: node scripts/shot.mjs "http://localhost:5173/play/" /tmp/a.png 1440 900 5000 "window.__fight(1,5)"
 * 実行する JS は、開発中だけ window に生やしたフック（__fight など）を呼ぶのに使う。全体を撮るときは FULL=1。
 * 戦闘の時間は自動では進まないことがある。動きを見たいときは、テストで状態を確かめる方が確実。
 */
import fs from 'node:fs';
const [, , url, out, w, h, wait = '3000', expr] = process.argv;
const t = await (await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0;
const pend = {};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) pend[m.id](m.result); };
await new Promise((r) => (ws.onopen = r));
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: +w < 800 });
await send('Page.navigate', { url });
await new Promise((r) => setTimeout(r, +wait));
if (expr) {
  const ev = await send('Runtime.evaluate', { expression: expr, awaitPromise: true });
  if (ev.exceptionDetails) console.log('JS エラー', JSON.stringify(ev.exceptionDetails).slice(0, 600));
  else if (typeof ev.result?.value === 'string') console.log('式の結果', ev.result.value);
}
await new Promise((r) => setTimeout(r, 600));
const sw = await send('Runtime.evaluate', { expression: 'document.documentElement.scrollWidth' });
console.log('横幅', sw.result.value, '（画面より広ければ横スクロールが出ている）');
const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!process.env.FULL });
fs.writeFileSync(out, Buffer.from(s.data, 'base64'));
await send('Target.closeTarget', { targetId: t.id });
process.exit(0);
