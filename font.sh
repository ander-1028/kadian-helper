#!/bin/sh
# 標題字型只留用到的字。改了標題之後執行：sh font.sh ChironGoRoundTC.ttf（需要 pip install fonttools brotli）
set -e
T=$(mktemp -d)
fonttools varLib.instancer "$1" wght=800 -o "$T/b.ttf" -q
node -e 'const D=require("./data.js"),f=require("fs");process.stdout.write(D.E.map(e=>e.q).join("")+D.D.map(d=>d.zh+d.brand).join("")+D.T.map(t=>t.zh).join("")+f.readFileSync("app.js","utf8")+f.readFileSync("index.html","utf8"))' > "$T/t.txt"
pyftsubset "$T/b.ttf" --text-file="$T/t.txt" --flavor=woff2 --layout-features='kern,palt' --output-file=title.woff2
ls -l title.woff2
