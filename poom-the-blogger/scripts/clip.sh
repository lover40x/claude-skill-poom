#!/usr/bin/env bash
# Cut a motion loop (folding, lifting into a car boot…) out of a YouTube/TikTok clip for a blog post.
# Usage: clip.sh <url> <start mm:ss> <seconds> <out-name> [width=720] [crop=]
#   crop: an ffmpeg crop filter, e.g. "crop=ih*9/16:ih" for a vertical cut-out of a 16:9 video
# Makes, in the current folder:
#   <out>.mp4         H.264 loop, no sound, faststart; what goes in the post (~150 KB for 6 s at 720w)
#   <out>.webp        animated WebP at 480w, the fallback where <video> can't be used (~250 KB)
#   <out>-poster.jpg  first frame, for the video's poster and the preview artifact
#   <out>.gif         only with GIF=1: a GIF is 5–10× the MP4 for the same clip, so avoid it on the site
# Needs yt-dlp (+ deno for YouTube's signature), ffmpeg, img2webp; gifsicle when GIF=1.
set -euo pipefail
url=$1 start=$2 secs=$3 out=$4 w=${5:-720} crop=${6:-}
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
# Only the seconds needed (plus 1 s), at most 1080p: never the whole video, never "-inf" (that pulls the rest of it).
s_sec=$(echo "$start" | awk -F: '{t=0; for(i=1;i<=NF;i++) t=t*60+$i; print t}')
yt-dlp -q --no-warnings --no-playlist -f 'bv*[height<=1080][ext=mp4]/bv*[height<=1080]' \
  --download-sections "*${s_sec}-$((s_sec + secs + 1))" -o "$tmp/src.%(ext)s" "$url"
src=$(ls "$tmp"/src.*)
vf="${crop:+$crop,}fps=24,scale=${w}:-2:flags=lanczos"
ffmpeg -v error -y -t "$secs" -i "$src" -an -vf "$vf" -c:v libx264 -crf 28 -preset slow \
  -profile:v high -pix_fmt yuv420p -movflags +faststart "$out.mp4"
ffmpeg -v error -y -i "$out.mp4" -frames:v 1 -q:v 3 "$out-poster.jpg"
mkdir "$tmp/fr"; ffmpeg -v error -y -i "$out.mp4" -vf "fps=12,scale=480:-2" "$tmp/fr/%03d.png"
img2webp -loop 0 -lossy -q 60 -d 83 "$tmp"/fr/*.png -o "$out.webp" >/dev/null 2>&1
if [ "${GIF:-0}" = 1 ]; then
  ffmpeg -v error -y -i "$out.mp4" -vf "fps=12,scale=480:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" "$tmp/g.gif"
  gifsicle -O3 --lossy=60 --colors 128 "$tmp/g.gif" -o "$out.gif" 2>/dev/null
fi
ls -l "$out".* "$out"-poster.jpg | awk '{printf "%5d KB  %s\n", $5/1024, $9}'
