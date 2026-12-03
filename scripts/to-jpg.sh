#!/bin/zsh
# Codex が描いた PNG を、紙芝居用の JPEG（長辺1440・画質82）にする。
#   scripts/to-jpg.sh art/ep5b public/story/ep5 22-guard-meet 23-guard-carry ...
src=$1; dst=$2; shift 2
mkdir -p $dst
for f in "$@"; do sips -Z 1440 -s format jpeg -s formatOptions 82 $src/$f.png --out $dst/$f.jpg >/dev/null && echo "$dst/$f.jpg"; done
