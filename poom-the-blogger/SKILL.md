---
name: poom-the-blogger
disable-model-invocation: true
description: Write, illustrate and publish an SEO blog post on a MAKEIO brand site (Shopify, e.g. www.monowheel.bike) built from real KOL clips, MarketingOS buyer data and search demand, with a generated cover. Use this whenever Poom wants a blog post, article, buying guide, comparison post or SEO content for a product, types /poom-the-blogger, or says "เขียนบล็อก", "เขียนบทความ", "ทำบทความ SEO", "บทความรีวิว", "blog post for <product>", "write an article that ranks for <keyword>", or asks to redo a blog cover or blog photos. Also use it to edit an already-published post (photos, cover, links).
---

# poom-the-blogger

One Thai (or local-language) article that wins search traffic for a product and sends it to product and collection pages. Real usage from KOL clips is the proof. MarketingOS (MOS) data tells you who buys and why. Worked examples, both on monowheel.bike blog `post`, Dec 2026:
- `kids-ride-on-suitcase-rumo`: one product, KOL photos, FAQ.
- `electric-pet-stroller-dog-travel`: a two-model comparison.

## Hard rules
- **Never publish without Poom's yes.** Create the article unpublished, show a preview, ask, then set `isPublished: true`.
- **Use only facts from the store.** Specs come from the live product page or description. Never invent specs, awards, quotes, reviews or owner stories. If the page contradicts itself (for example two motor wattages), leave the fact out and flag it to Poom. When Poom corrects a fact, use his exact wording everywhere: title, body, FAQ and alt text. Example: RUMO age is "แนะนำสำหรับเด็กอายุ 5 ปีขึ้นไป น้ำหนักไม่เกิน 40 กก.", not 3–12.
- **Nothing private goes on the site.** No prices, GP, KOL fees, barter or deal terms, and nothing from MOS except public post links. No buyer PII. No real survey numbers either: Poom found percentages "too geek". Write qualitatively instead ("ส่วนใหญ่…", "ผู้ซื้อบางคน…").
- **KOL content is "คลิปจากครีเอเตอร์" (clips from creators), never "independent reviews".**
  - Credit every frame and clip with the creator's handle. The credit links to the exact clip (`/video/<id>`), not the channel.
  - Show views only as rounded public counts ("ยอดชมราว 8 แสนครั้ง").
  - Skip clips that contradict a product rule, such as a 3-year-old on a 5+ product. List borderline ones for Poom.
- **Touch only this article and its own files.** Leave the theme, products, collections, pages and other articles alone. Fix theme clashes with a scoped `<style>` inside the article body.
- **Don't carry claims over.** Carry-on or airline claims always end with "check with your airline". Leave out unverifiable superlatives.

## 1. Pick the topic and keywords
- Search demand:
  - GSC queries for the site, from MOS's daily GSC pull.
  - Monthly keyword volume from treg (cheap per country).
  - Pick one head keyword plus 3–5 variants. Pet post example: รถเข็นสุนัข 720/mo, รถเข็นสัตว์เลี้ยง 390, พาหมาเที่ยว 140. RUMO example: กระเป๋าเดินทางเด็กนั่งได้, กระเป๋าล้อลากเด็ก, รถเข็นเด็ก.
- Which products to feature: revenue and stock by product from the hub (`silver.sales_lines`). Pick products with demand and stock, and the landing pages they should feed (product, collection, `/pages/...`).
- Who buys and why: hub Supabase `silver.order_surveys` joined to `silver.sales_lines` by order, filtered by nickname, brand or SKU name.
  - Exclude the default answer triple (Others / Travel / Over 60).
  - Use the result to choose angles and FAQ questions (trip abroad, no stroller, mall, gift from grandparents), never as published numbers.
- Customers page reasons-to-buy in MOS are another source of angles.

## 2. Collect KOL material (read-only)
- MOS DB: `plan.kol_deal_posts` for the product's nickname or brand. Take each post's public link, platform, creator handle and latest view stat. Never use fees or contacts.
  - Save a scratch list (link, handle, views) in the scratchpad, never in the repo.
- Watch the clips and pick moments that show real use: riding from several angles, opening, packing, detaching, the patterns, in-mall and airport use. Pick many creators, not just the famous ones. Poom wants usage over reach.
- Getting HD frames from TikTok:
  - Fetch the page with a cookie jar and Referer.
  - Parse `__UNIVERSAL_DATA_FOR_REHYDRATION__` → `video.bitrateInfo` and download the highest `PlayAddr` (1080×1920).
  - The default 576p stream looks pixelated.
- Grab frames with `ffmpeg -ss <t> -frames:v 1`. Write PNG: JPEG from ffmpeg can fail on non-full-range YUV.
- Make a contact sheet (PIL) to choose timestamps. Pick wide moments where the whole kid or pet and the product are in frame. Over-zoomed shots were rejected.

## 3. Write
- **Title (H1):** keyword first, then the promise. Example: "กระเป๋าเดินทางเด็กนั่งได้ RUMO พาลูกเที่ยวสนามบินไม่ต้องอุ้ม ใช้แทนรถเข็นเด็กได้". English kebab-case handle.
- **SEO title and description:** set the metafields `global.title_tag` (≤ ~60 chars, ends "| BRAND") and `global.description_tag` (≤ ~155 chars) on the article.
- **Body:**
  - Intro with the pain point, plus a link to the product.
  - Keyword H2s ("…คืออะไร", "ใช้แทนรถเข็นเด็กได้ไหม", "ขึ้นเครื่องได้ไหม").
  - A spec table, choose-by sections (weight, size, trip), safety tips and a clips section.
  - FAQ as `<details><summary>` panels (Poom wanted collapsible).
  - Closing CTA linking to the product and its collection (and the LINE/store page if the brand uses one).
- **Language:** plain everyday Thai with short sentences. Bold the keywords on their first use only.
- **Tags:** for example `buying-guide, compare, <model>, <category>`. Author: the brand name.

## 4. Images and cover
- **In-body photos:**
  - Full 9:16 frames from the clips at 720×1280. Poom: they are TikTok crops, so keep them vertical. Square and 3:4 crops were rejected.
  - Use grids of 3 with a caption ("ภาพจากคลิปของครีเอเตอร์ @handle" linking to the clip).
  - Give each photo a Thai alt text that includes a keyword.
- **Theme overrides:** the theme's `.rte` adds negative figure margins and big image margins. Start the body with a scoped style block, then use `<div class="mw-g"><figure><img…><figcaption>…</figcaption></figure>…</div>`:
  ```
  <style>.rte .mw-g{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(180px,1fr))!important;gap:16px!important;margin:20px 0!important}.rte .mw-g figure{margin:0!important;padding:0!important;min-width:0}.rte .mw-g img{width:100%!important;aspect-ratio:9/16;object-fit:cover;border-radius:8px;margin:0!important}.rte .mw-g figcaption{font-size:14px;margin:8px 0 0!important;padding:0!important}</style>
  ```
- **Embeds:**
  - TikTok: `<iframe src="https://www.tiktok.com/player/v1/<id>?description=1&music_info=0">` in a 9:16 box.
  - YouTube: `youtube-nocookie.com/embed/<id>` in a 16:9 box.
  - Facebook: a poster image linking to the post.
- **Cover:** 1200×628, the size the other blog cards use. Drawn in PIL, not generated by AI.
  - Fonts: Kanit Bold/Medium (the site's heading font, from google/fonts) with `ImageFont.Layout.RAQM` for Thai shaping.
  - No brand logo, because it is already on the site (Poom).
  - Tofu glyphs: emoji such as ✈ don't render in Kanit; leave them out.
  - Comparison posts: split the cover equally between the models with a VS badge, labels and the same kind of subject on each side (corgi vs corgi, big dog for the big model). A one-sided cover read as biased.
  - Kids/family posts must look cute. A dark blue band was rejected. What worked:
    - a warm yellow gradient with soft dots;
    - white-framed rounded photo cards, tilted ±5–7°, with soft shadows;
    - a smiling kid frame and a round sticker of the product's face;
    - a navy Kanit headline with an orange product pill.
  - Look at the render yourself before uploading: cropped heads, tofu, odd faces.

## 5. Shopify mechanics (Admin GraphQL connector)
- **Find things:**
  - Blog: query by handle (`post`).
  - Articles: use the top-level `articles(sortKey: PUBLISHED_AT, reverse: true)`, because `Blog.articles` has no sortKey.
  - Products: `productByIdentifier(identifier:{handle})`, because `productByHandle` is deprecated.
- **Upload files:**
  1. `stagedUploadsCreate` (resource IMAGE). With `httpMethod: PUT`, PUT the bytes with only `Content-Type: image/jpeg`; adding `x-goog-acl` gives 400. With POST, use curl `--form-string` for the signed fields plus `-F file=@…`, which returns 201.
  2. `fileCreate(originalSource: resourceUrl, alt: …)`.
  3. Use `https://cdn.shopify.com/s/files/1/<shop>/files/<name>?width=720`.
  - Avoid the `upload_file` tool: it needs the merchant's file picker.
- **Write the article:**
  - `articleCreate` / `articleUpdate(id, article:{body, image:{url, altText}, isPublished, tags})`.
  - Send only the fields you change. To swap a cover, send `image` alone, not the body.
  - Note for product or collection SEO: `seo:{title}` alone clears `seo.description`.
- **Clean up:** `fileDelete` on old covers and frames only after Poom says so. First check that a file isn't product media: `rumo_main_KV.jpg` was also image #4 in the product gallery.
- **Live checks:** a plain curl gets a bot challenge (403), so use the browser pane.
  - Add `?cb=N` to beat the storefront cache after an update.
  - Lazy images: scroll, or load each `currentSrc` with `new Image()`.

## 6. Preview → yes → publish → verify
1. Build a private claude.ai artifact preview. Artifacts block remote images and iframes, so inline the images as base64 data URIs (resized) and put labelled placeholders in place of the embeds. Republish it on each round.
2. Send Poom the link plus a short list of what changed and what is open, such as off-rule clips or spec conflicts. Comments on the artifact arrive in the session; reply in the thread.
3. On "publish": `articleUpdate isPublished:true`.
4. Verify the live page:
   - exactly 1 H1;
   - SEO title and description served, and og:image = the cover;
   - every image loads, and grid ratios are as intended;
   - iframes are present and the `<details>` panels render;
   - product and collection links work, required wording is present (age/weight rule), and there are no prices;
   - the blog list card shows the cover at 1.91:1 like its neighbours.
5. Record the article id, handle, file names, open items and Poom's decisions in the session's shared notes folder.

## Scratch layout (keep it out of the repo)
`scratchpad/{hd/ clips, vt/ frames, cover/ fonts+script, body.html, build_prev.py, prev/index.html}`. Reply to Poom in short Thai.
