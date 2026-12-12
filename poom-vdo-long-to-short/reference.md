# poom-vdo-long-to-short: files and commands

All paths are relative to the project folder `$VP/work/<project>/` unless they start with `$VP/` or `tools/`. `$VP` is `~/Documents/_Dev/Video producer`.

## Setup (every shell)
```bash
cd "$HOME/Documents/_Dev/Video producer/work/<project>"
source ../../tools/hf/env.sh          # sets $VP, keeps caches in the folder, telemetry off
export VP_SRC=1920x1080 VP_HI=        # 1080p sources: picture and sound share <clip>.mp4
```
- Python with numpy is `../../.venv/bin/python3`. Plain `python3` has no numpy and fails in frame_solver.
- Use `.venv` Python for `review_crops.py`, `cut_vertical.py` and `check_text.py`. Plain `python3` is fine for `make_edl.py`, `build_short.py`, `fetch_ranges.py` and `set_subj.py`.
- `yt-dlp` and `deno` are from Homebrew.
- Put scratch frames in the session scratchpad, never `/tmp`.

## Sources
```bash
yt-dlp --no-cookies-from-browser --js-runtimes deno -f 137,140 -g "https://www.youtube.com/watch?v=<id>" > urls-<id>.txt
yt-dlp --no-cookies-from-browser --skip-download --write-auto-subs --sub-langs th --sub-format json3 -o "<id>.th" "https://www.youtube.com/watch?v=<id>"
```
The URLs expire after a few hours. Refresh them when a fetch comes back short.

## clips.json
```json
{"_sources": {"F": "OpJb2kp94eI"},
 "c01": {"topic": "Short compare: front shock vs the old E2 Plus", "ranges": [["F", 74.6, 111.3], ["F", 492.5, 503.5]]}}
```
- Each clip's timeline is its ranges joined in order.
- Extra ranges that no cut uses are fine: they are B-roll stock.
- `python3 ../../tools/fetch_ranges.py [clip ...]` writes:
  - `<clip>.mp4`
  - `<clip>-map.json` (clip second → source second)
  - `<clip>-words.txt` (word timings in clip seconds)
- Parts are cached in `tmp-fetch/<clip>-<i>.mp4`. Delete them by name when a range changes.

## Analysis
```bash
bash ../../tools/ocr_section.sh <clip> [file.mp4]        # ocr-<clip>/ frames at 4 fps + ocr-<clip>.jsonl
../../tools/bin/people ocr-<clip>/*.png > people-<clip>.jsonl
ffmpeg -v error -i <clip>.mp4 -vf "scdet=threshold=10,metadata=print:file=-" -f null - | grep -o "lavfi.scd.time=[0-9.]*" | cut -d= -f2 | tr '\n' ' ' > shots-<clip>.txt
```

## plan.json (per clip, all times in clip seconds)
```json
{"cuts": [[1.5, 12.45], [13.25, 22.6]],
 "subj": [[0, 320, 220], [10.56, 316, 167, {"track": true}], [18.0, 200, 200, {"fit": true}]],
 "broll": [[3.8, 6.4, 55.75, 215, 190],
           [10.95, 12.45, 39.38, 270, 200, {"path": [[0, 270], [0.5, 270], [1.5, 470]]}],
           [11.98, 14.8, 52.0, 0, 0, {"src": "kol/k1-yudngan.mp4"}],
           [17.55, 19.55, 5.0, 0, 0, {"src": "kol/k2-waphrue.mp4", "kcrop": [1012, 1800, 34, 120]}]],
 "end": {"src": "c08", "from": 7.0, "dur": 7.0, "sx": 330, "sy": 200, "sound": "brand/sound/xmas-end-7s.wav"}}
```
- **cuts:** speech kept, on word boundaries (from `<clip>-words.txt`).
- **subj** `[t, sx, sy, opts]`: the subject point on a 640×360 preview of the source, from time t. Options:
  - `track`: follow the person nearest sx in `people-<clip>.jsonl`, smoothed.
  - `path`: hand-set `[[seconds into piece, sx], …]`.
  - `fit`: the whole wide region over its blur.
  - `min_zoom`.
- **broll** `[t0, t1, from, sx, sy, opts]`: show footage from `from` over the words t0–t1. The same options as `subj` apply, plus:
  - `src`: a vertical file used whole.
  - `kcrop`: `[w, h, x, y]` of that file, for cutting off a watermark.
- **end:** the shot under the end card (`src` may be another clip's file). `sound` mixes into the card.
- After editing, run `python3 ../../tools/make_edl.py` to write `edl.json`.
- `python3 ../../tools/set_subj.py <clip> <t> <sx> <sy> ['{"track":true}'] …` edits `subj` in place.

## shorts.json (per clip)
```json
{"model": "Ninebot E2 Plus II", "price": "15,900 บาท", "topic": "…", "hook": "E2 Plus II|ต่างจากรุ่นเดิมตรงไหน?",
 "captions": [[1.52, "ความต่างอยู่ตรงนี้"], [3.8, "E2 Plus II|ใส่[โช้คหน้า]เข้ามา"]],
 "spec": {"at": 30.8, "until": 39.15, "label": "กำลังมอเตอร์สูงสุด", "value": "500 W"},
 "notes": [[12.68, 14.8, "*disclosure shown top-left"]],
 "promo": {"tag": "CHRISTMAS SALE", "full": "19,900", "price": "15,900", "save": "ประหยัด 4,000 บาท",
           "until": "ราคานี้ถึง 31 ธ.ค. นี้เท่านั้น", "service": ["ทีมงานตอบทุกวัน 9:00–23:59 น.", "กรุงเทพฯ ส่งฟรี ด่วนใน 3 ชม."]}}
```
- Caption times are clip seconds, at the caption's first word.
- `|` breaks the line. `[word]` highlights it in blue #0050D6, at most one per line.
- `spec` and `notes` are optional. Without `promo` you get the plain end card.

## Review and render
```bash
../../.venv/bin/python3 ../../tools/review_crops.py <clip>      # review-<clip>.jpg, 5 frames per piece; prints piece list
for n in c01 c02; do
  ../../.venv/bin/python3 ../../tools/cut_vertical.py $n >/dev/null &&
  ../../.venv/bin/python3 ../../tools/check_text.py $n > check-$n.txt &&
  python3 ../../tools/build_short.py shorts.json edl.json $n ../out-<project>/$n >/dev/null &&
  ( cd ../out-<project>/$n && HOME="$VP/home" "$VP/tools/hf/node_modules/.bin/hyperframes" render --quality delivery --fps 25 -o "$VP/work/out-<project>/$n.mp4" )
done
```
- Ten clips take about 7 minutes: run them in the background.
- A HyperFrames lint *error* is worth fixing; the nested-structure warnings are expected.
- Changing only captions or the card needs just `build_short.py` + render. Crops or cuts need `cut_vertical.py` too.

## Preview page
```bash
ffmpeg -i $n.mp4 -vf scale=720:1280 -c:v libx264 -crf 24 -preset medium -c:a aac -b:a 128k -movflags +faststart <preview>/$n.mp4
ffmpeg -ss 1.5 -i $n.mp4 -frames:v 1 -vf scale=540:-2 -q:v 4 <preview>/$n.jpg
```
- Keep `index.html` next to the files: a grid of `<video src poster controls preload="none">` with the topic, hook and source links (`https://youtu.be/<id>?t=<s>`).
- Republish to the same artifact slug with the live `base_version`.
