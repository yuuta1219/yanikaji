#!/bin/zsh
# Codex に紙芝居の絵を描いてもらう。1枚ずつ別の codex を同時に走らせる（上限が高ければ5〜6枚同時でよい）。
#   scripts/codex-images.sh <絵のフォルダ> <番号:ファイル名:参考画像> ...
# 例: scripts/codex-images.sh art/ep5b 1:22-guard-meet:ref-guard.png 2:24-sl:ref-sl.png
# フォルダには PROMPT.md（templates/images/PROMPT.template.md から作る）と ref-*.png を置いておく。
# 共通で渡す参考画像: ref-hero.png（主人公）, ref-world.png（画風）, ref-buddy.png（相棒など）。あるものだけ渡す。
set -u
d=$1; shift
cd $d || exit 1
for job in "$@"; do
  n=${job%%:*}; rest=${job#*:}; f=${rest%%:*}; ref=${rest#*:}; [ "$ref" = "$rest" ] && ref=""
  imgs=(); for r in ref-hero.png ref-world.png ref-buddy.png ${=ref}; do [ -n "$r" ] && [ -f $r ] && imgs+=(--image $r); done
  (
    echo "PROMPT.md を読んで、その指示どおりに画像を作って保存して。今回の担当: $n 番（$f.png）だけ。すでにあるファイルは飛ばす。" \
      | codex exec --skip-git-repo-check -s workspace-write -C . "${imgs[@]}" - > codex-$n.log 2>&1
    if grep -q "usage limit" codex-$n.log; then echo "上限: $n $f"; elif [ -f $f.png ]; then echo "できた: $f.png"; else echo "失敗: $n $f（codex-$n.log を見る）"; fi
  ) &
done
wait
echo "全部おわり。できた絵は必ず目で見て、キャラの見た目・設定（タバコを吸わない場面など）と合っているか確かめる"
