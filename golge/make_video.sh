#!/usr/bin/env bash
# Kareler + ses -> 9:16 MP4.  Kullanım: make_video.sh KARE_DIZINI SES.wav CIKTI.mp4
set -euo pipefail
FR="$1"; WAV="$2"; OUT="$3"
DUR=26.4
ffmpeg -y -framerate 24 -i "$FR/f_%04d.png" -i "$WAV" \
  -vf "fade=t=in:st=0:d=0.25,fade=t=out:st=25.55:d=0.85,format=yuv420p" \
  -af "afade=t=in:st=0:d=0.15,afade=t=out:st=25.4:d=1.0" \
  -c:v libx264 -preset slow -crf 18 -profile:v high -movflags +faststart \
  -c:a aac -b:a 192k -t $DUR "$OUT"
