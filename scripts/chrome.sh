#!/bin/zsh
# 画面確認用のヘッドレス Chrome を、ポート 9333 で裏で起動する（shot.mjs が使う）。もう動いていれば何もしない
curl -s http://127.0.0.1:9333/json/version >/dev/null 2>&1 && { echo "もう起動している"; exit 0; }
DIR=${TMPDIR:-/tmp}/harness-chrome
mkdir -p $DIR
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9333 \
  --user-data-dir=$DIR --no-first-run --hide-scrollbars --autoplay-policy=no-user-gesture-required \
  --allow-file-access-from-files about:blank > $DIR/chrome.log 2>&1 &
for i in {1..20}; do curl -s http://127.0.0.1:9333/json/version >/dev/null 2>&1 && { echo "起動した"; exit 0; }; sleep 0.5; done
echo "起動できなかった（$DIR/chrome.log を見る）"; exit 1
