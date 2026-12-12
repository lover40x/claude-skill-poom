---
name: poom-vdo-long-to-short
disable-model-invocation: true
description: Turn MONOWHEEL's long YouTube reviews into Thai-captioned 9:16 shorts (TikTok, Reels, Shorts), such as a set of remarketing clips for one model, one topic per clip, with KOL B-roll and a promo end card. Use when Poom types /poom-vdo-long-to-short, or asks to "cut shorts from this review", "ทำคลิปสั้นจากรีวิว", "ตัดคลิปสั้น", "ทำ remarketing vdo", "make 10 clips for <model>", or wants to redo crops, captions or the end card of such shorts.
---

# poom-vdo-long-to-short

Long review on MONOWHEEL's YouTube → a set of 1080×1920 shorts, one topic each (feature, usage, tip, short compare, spec, accessories), each ending on an end card. Poom reviews every clip on a private preview page and sends screenshots with notes. Expect 2–3 rounds.

Worked example (Dec 2026): 10 E2 Plus II remarketing clips with a Christmas promo end card. Its files are in `~/Documents/_Dev/Video producer/work/e2plus-remarketing/`, and the preview is the artifact "E2 Plus II remarketing clips". Copy its files as the starting point.

Everything runs in `~/Documents/_Dev/Video producer` (the "VP" folder). Read `$VP/STYLE.md` (editing rules) and `$VP/README.md` (the tools) before cutting. File formats and commands: [reference.md](reference.md).

## Hard rules
- **Facts only from monowheel.bike's product page.** Read the live page first and note every spec and price. Spec cards and the end card must match it.
  - Drop any angle the page doesn't back up, even if the presenter says it. Cruise control and the anti-theft lock were dropped for E2 Plus II for this reason.
  - Watch for other models' specs on the same page (14.8 kg was the D18W, not the E2 Plus II).
- **Captions match the speech** (cleaned of filler). Arabic digits. Model names in Latin script.
- **Post nothing** to TikTok, Facebook or YouTube. Deliver files and a preview page.
- **Commit nothing in the MarketingOS repo; don't switch its branches.** All work stays in the VP folder, which stays self-contained and deletable.
- **Footage:**
  - Download only the sections you need from MONOWHEEL's own channel, plus KOL posts from the MarketingOS KOL section (Poom: rights are fine).
  - Never pass browser cookies. Skip any post that needs a login, and tell Poom which.
- **No AI voice, AI images or stock footage.** Music only where Poom asks (so far: on the end card). The rest of the clip is a voice-only master; music goes on in-app.
- **No bit.ly.** LINE is https://line.me/R/ti/p/@monowheel.
- **If this becomes a MarketingOS feature,** every AI call goes through MOS's AI client (MarketingOS CLAUDE.md). For a local pilot, local Claude is fine.

## Ask Poom first (one message)
1. Which video(s) and model. How many clips. Does each clip get its own topic, or are some angles on one topic? "10 clips" meant 10 outputs, one topic each.
2. **Price on screen.** The video's spoken price, or the store's current price? Store promos change (E2 Plus II: ฿19,900 in the video, ฿15,900 on the store).
3. End card:
   - Plain (model, price, LINE), or a promo?
   - For a promo: theme, full price to strike, promo price, end date, and the service lines. The E2 Plus II lines were "ทีมงานตอบทุกวัน 9:00–23:59 น." and "กรุงเทพฯ ส่งฟรี ด่วนใน 3 ชม.".
4. Any KOL footage to bring in (default: yes, tagged to the same model).

## Steps
1. **Facts.** Read the product page. List the specs and the price you'll use.
2. **Transcript and topics.**
   - Get YouTube's Thai word timings (json3) for each source and a plain transcript with timestamps.
   - Pick one range set per clip in `clips.json`. Cut on sentence boundaries; one clear story per clip (claim → show → payoff).
   - Aim for 20–35 s of speech.
   - Check every range: wrong time maths once grabbed the app section instead of the car trunk. Check the model too: the tail of a review may show the *old* model.
3. **Fetch.** `yt-dlp -g` stream URLs into `urls-<id>.txt` (no cookies), then `fetch_ranges.py`.
   - It refuses short parts (throttled streams). Refresh the URLs and delete the bad part *by name*, never by glob: zsh aborts the whole `rm` when one glob matches nothing.
4. **Analyse each clip:**
   - `ocr_section.sh <clip>` for burned-in text.
   - `tools/bin/people ocr-<clip>/*.png > people-<clip>.jsonl` for person boxes, used to track riders.
   - `ffmpeg scdet` for shot changes into `shots-<clip>.txt`. Add the dissolves scdet misses.
5. **Plan** in `plan.json`: cuts, subject points, B-roll, end shot. Then `make_edl.py`. Visual rules from Poom's feedback:
   - **Show what the words say.** When the voice talks about a part (the shock, the tyre, the hook), cut to B-roll of that part. Even from another section of the review, add it as an extra range in `clips.json`. "Talking about the shock but only see the host" was a fail.
   - **Moving subject → `track` or `path`** (the crop pans with it). A static crop on a rider who crosses the frame loses them.
   - **Wide action → `fit`.** Use it when folding, trolley wheels, dragging or a car trunk don't fit 9:16; the region shows whole over its own blur.
   - **Don't skip the moment the viewer wants to see** (the stem hooking onto the fender). Keep the words around it.
   - **Spec card only when the caption doesn't already say the number.** Duplicates were flagged.
6. **Review crops before rendering.** `review_crops.py <clip>` gives 5 frames per piece with the crop box. Look at every row.
   - Fix subjects with `set_subj.py`.
   - Fix B-roll that runs over a shot change into the next shot.
   - Fix pans that cross the source's watermark (the solver prints `PATH CROSSES OVERLAY`).
7. **Captions and hook** in `shorts.json` (STYLE.md rules). The hook card shows for the first 2.3 s.
8. **Render** each clip: `cut_vertical.py`, then `check_text.py`, then `build_short.py`, then `hyperframes render`.
   - Read `check-<clip>.txt`. Shirt prints, deck prints and venue signs are fine; burned-in titles and subtitles are not.
   - Then look at a 1 fps strip of every finished clip. The text is too small to proofread at that size, but you can see shots, crops and order.
9. **Preview.**
   - Make 720p copies and posters.
   - Write the `index.html` grid: per clip the topic, hook and source timestamp links, plus round notes.
   - Publish a private artifact with `publish_files`. It's flaky with many large files, so upload in batches of 2–6 and retry.
   - Reply to Poom in Thai: what changed, what you couldn't do, and anything to check by ear.

## KOL B-roll
- **Find posts.** Use Supabase `execute_sql` (read-only SELECT) on the MarketingOS project (this skill is public, so its ref isn't written here: get it from `list_projects`). Join `plan.kol_deal_posts` → `plan.kol_post_targets` → `hub.nicknames` (code, e.g. `SEGE2PlusII`), and `plan.kol_accounts` for the handle. Never select `plan.kols` (phone, address) or any fee or payment table.
  - Use only posts tagged to the exact model. E2 Pro is not the E2 Plus II.
- **Fetch.**
  - `yt-dlp --no-cookies-from-browser` into `work/<project>/kol/`.
  - Facebook reels usually work. TikTok returned 403, and some FB posts need a login: skip those and tell Poom.
- **Find clean seconds.**
  - Run `ocr_section.sh k1 kol/<file>.mp4` and list seconds with no text, ignoring "ninebot" deck print.
  - KOL reels often have burned-in subtitles. Use only text-free moments.
  - Crop off a creator's corner watermark with `kcrop`.
- **Place.** Use KOL shots where real-life use beats the review's footage: outdoor riding, accessories on the right model, daylight details. Say on the preview page whose reels were used.

## Christmas / promo end card (built)
- Files:
  - `tools/promo_card.py`: HTML, CSS and GSAP for the card.
  - `tools/xmas_sting.py`: the sound, synthesised (public-domain Jingle Bells in music-box style, sleigh bells, swoosh, chime). No samples.
- Beat (s from card start): full price lands big 0.45 → red slash 1.35 → promo price pops 1.75 with "ประหยัด X บาท" → details 2.5.
  - `BEATS` must match in both files.
- Length is 7 s over moving footage. E2 Plus II used c08 night underglow, 7.0–14.0.
- The card sound is mixed under the voice at about −15 LUFS (`cut_vertical.py`, end `sound`). The clip fades to black over the last 0.45 s.
- `promo` in `shorts.json` holds: tag, full, price, save, until, service.
- Check frames at 0.5, 1.3, 2.1, 3.0 and 6.4 s into the card. Poom can't be shown audio, so ask him to listen.
- For another season, copy promo_card.py's decor functions and the sting rather than editing the Christmas ones in place.

## Poom's feedback so far (don't repeat these)
- End frames must not freeze: the card plays over moving footage and fades out.
- The end card must not be silent or too short. The discount needs to be loud: big full price first, then the slash, then the new price.
- A clip that doesn't tell a story fails. The first c09 was two half-tips over POV footage.
- Crops off the subject, and over-tight crops that hide the action, fail.
