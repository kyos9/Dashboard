#!/bin/sh
# 목업 19 · 20 의 글꼴 후보를 assets/fonts-19/ 에 받는다(저장소에는 올리지 않는다 — .gitignore).
# 모두 SIL OFL 1.1. 앱에 넣기로 고르면 그때 font-subset.py 로 부분집합을 만들어 frontend/src/assets/fonts/ 에 둔다.
set -e
cd "$(dirname "$0")"; T=$(mktemp -d); O=assets/fonts-19; mkdir -p $O
(cd $T && for p in wanted-sans@1.0.3 @sun-typeface/suit@2.0.5 nanumsquareneo@0.0.5 @fontsource/ibm-plex-sans-kr@5.3.0; do npm pack -q $p; done && for t in *.tgz; do mkdir "${t%.tgz}"; tar xzf $t -C "${t%.tgz}"; done)
python3 ../font-subset.py $T/wanted-sans-1.0.3/package/fonts/webfonts/variable/complete/woff2/WantedSansVariable.woff2 $O/wanted.woff2 400 800
python3 ../font-subset.py $T/sun-typeface-suit-2.0.5/package/fonts/variable/woff2/SUIT-Variable.woff2 $O/suit.woff2 400 800
for w in bRg cBd dEb eHv; do cp $T/nanumsquareneo-0.0.5/package/woff2/NanumSquareNeoTTF-$w.woff2 $O/nsneo-$w.woff2; done
rm -rf $O/ibmplex && cp -r $T/fontsource-ibm-plex-sans-kr-5.3.0/package $O/ibmplex
