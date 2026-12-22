#!/bin/bash
# bash bitir.sh görüntü.mp4 karışım.wav çıktı.mp4 [kbps=8000]  -> görüntü + ses, iki geçişli son kodlama
set -e; V=$1 A=$2 O=$3 M=${4:-8000} T=$(mktemp -d); trap 'rm -r "$T"' EXIT
AF="volume=${KAZANC:-3.0}dB,aresample=192000,alimiter=limit=0.82:attack=4:release=90:level=false,aresample=48000"
X="-c:v libx264 -preset ${HIZ:-medium} -profile:v high -b:v ${M}k -maxrate $((M*2))k -bufsize $((M*3))k -pix_fmt yuv420p -g 60 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -passlogfile $T/x"
ffmpeg -v error -y -i "$A" -af "$AF" -c:a pcm_s16le "$T/ses.wav" # 16 bit: AAC kodlayıcı ondalıklı girişte tepe taşırıyor
ffmpeg -v error -y -i "$V" -an $X -pass 1 -f null -
ffmpeg -v error -y -i "$V" -i "$T/ses.wav" -map 0:v -map 1:a $X -pass 2 -c:a aac -b:a 256k -ar 48000 -metadata title="Kuğulu Park" -metadata:s:a:0 language=tur -movflags +faststart "$O"
