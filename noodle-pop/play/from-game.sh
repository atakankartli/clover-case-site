#!/bin/bash
# Copies the app's game into this folder for the web. Usage: ./from-game.sh /path/to/noodle-pop-game/www
# Changes made to the copy: pictures become webp, web.js is added, native.js no longer owns leave(),
# web-wide.patch puts the lid beside the board on computers. The three coloured closed lids
# (case-closed-{tri5,hex5,heart5}.webp) carry the game's name here and are left alone.
set -euo pipefail
src=$(realpath "$1"); cd "$(dirname "$0")"
mkdir -p sprites
cp "$src"/{play.html,three.min.js,logic.js,sfx.js,i18n.js,store.js,native.js,deseam.js,fx.js,play3d.js} .
( cd "$src/sprites"; ls case-{base,lid}{,-tri5,-hex5,-heart5}.png case-closed.png case-hinge.png case-lid-side.png mc-{blue,cream,green,lavender,lime,magenta,orange,pink,red,sky,slate,yellow}.png \
  ball-{blue,cream,green,lavender,lime,magenta,orange,pink,red,sky,slate,yellow}.png badge.png panel.png glint.png coin.png cat-ginger.png chest-star.png chest-boss.png fx-{hint-spark,time-frozen,magnet-lock}.png \
  ic-{back,back-3d,bulb,chest,clock-3d,flame,flip-3d,freeze-3d,grid,hand-3d,jar-3d,magnet-3d,reset-3d,star,turn-3d}.png timer-ice-overlay.png bg-table.jpg ) |
  xargs -P6 -I{} sh -c 'convert "$1/sprites/$2" -quality 88 -define webp:alpha-quality=95 -define webp:method=6 -define webp:use-sharp-yuv=true "sprites/${2%.*}.webp"' _ "$src" {}
sed -i -E "s/\.(png|jpg)\b/.webp/g" play.html play3d.js store.js fx.js
grep -q '^const leave = PAGE.leave;$' native.js; sed -i 's/^const leave = PAGE.leave;$/\/\/ leave() is in web.js/' native.js
sed -i 's#fonts/Fredoka.ttf#../../home/art/fredoka.woff2#; s#<script src="deseam.js"></script>#<script src="web.js"></script>\n&#' play.html
grep -q 'web.js' play.html
patch -p1 < web-wide.patch
