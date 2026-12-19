#!/bin/sh
# Собирает SYSTEM/index.html из src/
cd "$(dirname "$0")"
cat src/1_head.html src/2_state.js src/3_audio.js src/4_fx.js src/5_game.js src/6_ui.js src/8_boot.js > index.html
echo "index.html: $(wc -c < index.html) bytes"
