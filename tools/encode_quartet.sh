#!/bin/bash
# Frames from capture_quartet.py -> one mp4 per scene (same settings) -> joined without re-encoding -> sound added.
# usage: encode_quartet.sh <frames dir> <mix.wav> <out.mp4> [scene numbers to re-encode, default all]
set -e
FR=$1; AU=$2; OUT=$3; shift 3; W=$(dirname "$FR")/scenes; mkdir -p "$W"
B=(0 150 552 954 1230 1506 1770 1980 2238 2580)          # first frame of each scene (scene start time x 30)
ONLY="$*"; : > "$W/list.txt"
for i in $(seq 0 8); do
  f=$(printf '%s/s%02d.mp4' "$W" $i); echo "file '$f'" >> "$W/list.txt"
  if [ -n "$ONLY" ] && ! [[ " $ONLY " == *" $i "* ]] && [ -s "$f" ]; then continue; fi
  n=$((B[i+1]-B[i]))
  ffmpeg -v error -y -framerate 30 -start_number ${B[i]} -i "$FR/f%05d.jpg" -frames:v $n -vf format=yuv420p -c:v libx264 -crf 20 -preset medium -g 60 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 "$W/tmp_s$i.mp4"
  mv "$W/tmp_s$i.mp4" "$f"
done
ffmpeg -v error -y -f concat -safe 0 -i "$W/list.txt" -c copy "$W/tmp_video.mp4" && mv "$W/tmp_video.mp4" "$W/video.mp4"
ffmpeg -v error -y -i "$W/video.mp4" -i "$AU" -map 0:v -map 1:a -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=11 -ar 48000 -c:a aac -b:a 192k -movflags +faststart -shortest "$W/tmp_out.mp4" && mv "$W/tmp_out.mp4" "$OUT"
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames -of compact "$OUT"
