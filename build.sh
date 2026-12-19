#!/bin/sh
# Собирает SYSTEM/index.html из src/
cd "$(dirname "$0")"
cat src/1_head.html src/2_core.js src/3_audio.js src/4_fx.js src/5_logic.js src/6_screens.js src/7_screens2.js src/8_init.js > index.html
echo "index.html: $(wc -c < index.html) bytes"
