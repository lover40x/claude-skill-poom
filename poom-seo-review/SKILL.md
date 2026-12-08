---
name: poom-seo-review
disable-model-invocation: true
description: SEO review and fixes for a MAKEIO brand store (Shopify) in its local language, ranked by revenue, not by search volume. It reads Search Console and customer data from MarketingOS (MOS), gets keyword volumes through treg, audits the technical foundation, fixes titles, descriptions, FAQ and schema, fills ALT TEXT FOR EVERY IMAGE, and reports in a private artifact. Use this whenever Poom says "SEO review", "optimise SEO", "ทำ SEO", "ปรับ SEO เว็บ", "เช็ก SEO", "alt text", "ใส่ alt รูป", "คนเสิร์ชอะไร", "ทำให้เว็บติด Google", "keyword ไหนดี", or names a store (monowheel.bike, playerbox.co, airwheel.ae, …) with search, Google ranking or Search Console in mind. Also use it for one product or page ("ทำ SEO หน้า RUMO").
---

# poom-seo-review

Get more of the right people from Google to the pages that make money: the local language, the spellings people actually type, and a clean technical base. Worked example: monowheel.bike (Thailand), live theme "website-mw-shopify/main", run on 2026-12-05. Swap in the store, theme, GSC property and country for other brands.

## Ground rules
- **Writes need Poom's OK in this conversation.** Content changes (SEO fields, alts, descriptions) go live at once, so read first, say how many records change, then write. Theme edits: `theme_commit`, show what changed, and `theme_publish` only after he says yes.
- **No secrets, prices, GP, KOL fees or PII** in anything public (pages, GitHub, this skill). Artifacts stay private.
- **Only read the MOS DB (SELECT).** Ad changes go through `scripts/ads-change.ts` only. Never change Poom's browser sign-ins.
- **Don't break what's there:** the GTM tag, phone-reveal links (`a[data-reveal]` script in `layout/theme.liquid`), LINE buttons, branch coordinates. With metaobjects, edit data only and never add fields or definitions (Poom 2026-12-05).
- **Only facts from the store's own pages.** If a spec isn't written anywhere, ask Poom rather than inventing it. Poom corrected RUMO's age range (the page said 3–12, the truth was 5+, limited by weight), so check claims with him before they spread.

## 0. Start with the pull script (MOS repo, `scripts/seo-pull.ts`)
Run it from the MarketingOS main checkout in a Terminal tab (never print secrets). Sites: `monowheel`, `playerbox`, `liberlive`, `airwheel-au`, `airwheel-ae`, `airwheel-sa`, `segway-id`, or `all` (config in `lib/seo.ts` SEO_SITES: GSC property, origin, country, DataForSEO location/language, theme id where known; add a site there).
```
sh scripts/with-secrets.sh npx tsx scripts/seo-pull.ts --site monowheel                     # database only, free
sh scripts/with-secrets.sh npx tsx scripts/seo-pull.ts --site monowheel --volume --serp 15 --tech
```
Output in `.scratch/seo/<site>/<date>/` (gitignored):
- `queries.csv`: query × clicks × impressions × impression-weighted position × top page × monthly volume.
- `pages.csv`: page × clicks × impressions × query count × top query × GA4 organic sessions × **key events** (contacts/purchases from `bronze.ga4_day`, google/organic). Rank fixes by pages that bring contacts, not just clicks.
- `opportunities.csv`: queries at position 4–20, scored impressions × log2(pos/3).
- `cannibals.json`: queries where ≥2 of our pages each take ≥15% of impressions (see 2b).
- `serp.json` (`--serp N`, ~$0.004 a query): Google mobile top 10 for the top N opportunities through DataForSEO advanced, `features` (ai_overview, local_pack, short_videos, video, people_also_ask…), PAA `questions`, `ai_cites` (domains the AI Overview cites, `ai_cites_us` = how often it cites us), and the top 3 rival pages: H1, H2s, text length, image count, schema types, FAQ yes/no.
- `tech.csv` (`--tech`): URL Inspection for the home page + top 20 pages (indexed?, coverage, robots, Google's vs our canonical, rich result types and their warnings), plus PageSpeed for the first 6 (CrUX real-user LCP/INP/CLS and lab scores).
What the run taught (2026-12-05): DataForSEO wants an ARRAY of tasks and answers 200 with its own `status_code` inside (40503 = not an array, 40501 = a keyword with symbols or 𝗳𝗮𝗻𝗰𝘆 letters, which kills the whole batch). Google's organic links come back as `google.com/goto?…` on mobile and desktop alike: the site is in `breadcrumb`. PageSpeed runs as the service account: the PageSpeed Insights API must be enabled on the service account's own Google Cloud project (the MarketingOS one, under the work Google account). monowheel 2026-12-07: real-user LCP ~1.1 s, INP ~140 ms, CLS 0 (all FAST) but lab mobile performance 38–58, so real users are fine and the lab score isn't worth chasing. Rival sites behind Cloudflare/Shopify bot walls (monowheel itself, airwheel.com.au) answer 403: read those in the browser pane.

## 1. Data: what matters (read-only, the MOS Supabase project)
- **Search Console:** `bronze.gsc_day` (site e.g. `sc-domain:monowheel.bike`, date, query, page, country `tha`, device, clicks, impressions, position) and `bronze.gsc_site_day` for totals. Use an impression-weighted position: `round((sum(position*impressions)/nullif(sum(impressions),0))::numeric,1)` (the `::numeric` cast is required). Take the last 90 days by query and by page, and filter queries by product/category words (with `ilike`).
- **Revenue:** use brand share from `hub.monthly_revenue` (and `hub.sales_lines` for products), last 6 months, in the store's country. Rank all work by this. At monowheel three brands made most of the revenue, so a high-volume term for a product you don't sell gets skipped.
- **Who buys and why:** `hub.order_surveys` (group_type, residence, decision_maker_age, reason_to_buy) and the customer intents (`customers.intents`, `customers.reason_intents`). They show the angle each product needs, e.g. a gift for kids → ของขวัญวันเด็ก; families → luggage/kids; pet riding → a pet page. Check the columns first (`information_schema.columns`).
- **KOL proof (optional):** `plan.kol_deal_posts` + `plan.kol_post_targets` (nickname/brand) + `plan.kol_post_stats` (latest day) + `plan.kol_accounts` (handle, followers). Find the nickname in `hub.nicknames`, e.g. RUMRideBag. Never select `plan.kols` (phone/address) or any cost or payment table. Public links, handles and views only.
- **Volumes through treg:** `POST https://treg.to/call/dataforseo.google.keywords.volume`. The body is an **array**: `[{"keywords":[...],"location_code":2764,"language_code":"th"}]` (2764 is Thailand; the error code 40503 means the body was not an array). It costs about $0.09 a call per country, with up to ~30 keywords in one call. Run it with the token from Bitwarden through the repo script, in a Terminal tab: `bash scripts/with-secrets.sh sh <script>`. The script curls with `X-Treg-Token: $TREG_TOKEN` and `X-Treg-Route-Max-Cost: 0.30`. Never print the token. What works and what doesn't:
  - Monthly volume works, but Keyword Planner rounds into buckets.
  - Google Trends is too sparse for brand terms (2026-11-23 test).
  - Baby or stroller terms (รถเข็นเด็ก…) come back with **no volume** (restricted category). That isn't zero: use GSC impressions instead.
  - Our own brand terms are better tracked daily from GSC.

**Rank opportunities by** brand revenue × buying intent × the gap to the top 3. Brand/model queries already at #1–2 need only a check.

## 2. Audit checklist
Fetch rendered pages, not theme files alone. Sites behind Cloudflare return 403 to curl, so use the browser pane: `fetch()` from the same site, then parse with DOMParser.
- **Technical:** self-canonical on the right host; robots.txt and sitemap; noindex on duplicates (`/collections/all` vs `all-products`, old `/pages/*`). Hidden pages that are still in the sitemap need `seo.hidden`. Check page weight (HTML 250 KB–1 MB, image count).
- **Structured data:** Organization, WebSite, Product, Breadcrumb, FAQPage, Article. Look for **duplicates**: a theme snippet that repeats what `article | structured_data` already outputs.
- **H1:** exactly one per page. A form or dialog title inside a product page must be h2.
- **On-page:** SEO titles and descriptions in the local language, using the spellings people search (โกคาร์ท, not โกคาร์ต), and the right category word: an e-bike is not "สกู๊ตเตอร์ไฟฟ้า", and a scooter with a seat but no pedals is still a scooter (ask). Look for pages with no copy, and for copy pasted from another product (RUMO's hidden FAQ held Ninebot E3 questions).
- **FAQ sections:** fill them with real Q&A in the local language and make sure the section outputs FAQPage schema. Take the questions from SERP `questions` (People Also Ask), comment-intent questions (MOS #206, `customers.reason_intents`) and survey reasons, never invented ones.
- **Rich results from Google's side:** `tech.csv` `rich_issues`. On monowheel (2026-12-05) every product warned on missing `shippingDetails`, `hasMerchantReturnPolicy`, `aggregateRating`/`review` and a VideoObject `uploadDate` without timezone. Shipping/returns can be set store-wide in Merchant Center or the JSON-LD snippet; never invent ratings.

## 2b. Cannibalisation (`cannibals.json`)
For each query split across pages: decide which page should own it (the one that sells the thing searched; a collection for category words, the product for model words), then pick the lightest fix: internal links from the loser to the owner with the query as anchor → retitle the loser to its own intent → canonical to the owner → merge + `urlRedirectCreate` (only for real duplicates, with Poom's yes). Ignore splits between a page and its own `?variant=` / `#` URLs; ignore brand queries where both pages rank top 3.

## 2c. Competitor gap (`serp.json`)
Per opportunity: who holds 1–3, whether they are stores, marketplaces (Shopee/Lazada), Facebook pages or media; how long and how structured their page is versus ours (H2 topics we lack, FAQ, comparison tables, video); which SERP features we're missing (local pack → Google Business Profile, short_videos → KOL clips on TikTok/YouTube with the keyword in the title, ai_overview → see 5b). A gap a page fix can't close (an article, a guide, a comparison) goes to /poom-the-blogger (6b).

## 3. Image alt text (every image)
1. Read all of it: product media (`products{media{id alt}}`), collection images (`collection{image{altText}}`), article bodies (`<img alt>`), and rendered pages for theme or section images (logos, banners).
2. Pattern, in the local language and in searchers' words: `<category word> <Brand Model>`; then `– <promo text>` for promo images; then `– รูปที่ N` for the image's position. Example: "สกู๊ตเตอร์ไฟฟ้า Segway Ninebot MAX G3 – รูปที่ 3". Fill the blanks and fix wrong category words. Accessories can stay as they are if they sell little.
3. Tell Poom how many images change per product, write the old pattern to a rollback note, then write:
   - Products: `fileUpdate(files:[{id:"gid://shopify/MediaImage/…", alt:"…"}])`, about 80 per call. Pass the strings as variables so Thai text is escaped.
   - Collections: `collectionUpdate(collection:{id, image:{altText}})`. It keeps the image file and the SEO fields.
   - Read everything back afterwards.
4. Theme or section images: alt lives in the section settings or Liquid. Fix them with theme_bash (see 4).

## 4. Shopify mechanics and pitfalls
- **`productUpdate` / `collectionUpdate` with `seo:{title}` alone CLEARS `seo.description`.** On 2026-12-05 this wiped 12 descriptions. Always read first and send both title and description, then read back. Keep old values in a rollback note. Use `collectionUpdate(collection:…)`: the `input:` form is rejected.
- **Pages:** set the SEO title and description through the `global.title_tag` and `global.description_tag` metafields. **Articles:** `articleUpdate(id, article:{body})`; to find one, use root `articles(query:)`. **Redirects:** `urlRedirectCreate` for retired handles.
- **theme_bash is rate-limited** (about a 60 s wait when busy). Put reads, greps and edits in one script and use `rg` over `grep -r` (grep timed out). Templates are JSON with a comment header, so read them with `jq --jsonc`. Validate before committing.
- **Commit and publish:** theme_commit saves a version but does not go live. theme_publish needs Poom's yes. Before publishing, check whether another session has pending or committed work on the same theme (shared notes, and `rg` for its code), because a publish ships every commit on that theme. If another session edits `layout/theme.liquid`, it should build on your commit, and you both say so in the shared notes.
- Noindex is driven by the lists in `layout/theme.liquid` (`_hidden_handles`, `_hidden_collections`, …): add to them rather than adding new logic.

## 5. Off-page and intent
- **Google Business Profile** for every own branch: "ร้าน…ใกล้ฉัน" searches are won in the map pack, not on the page.
- **Intent mismatch:** when people searching want to *play* rather than buy (โกคาร์ท), send them to the experience site (Playerbox) with a booking box and a UTM link (`utm_source=<store>&utm_medium=referral`).
- **Product type and the Shopping feed:** a wrong `productType` (e-bikes set as "Electric Scooter") hurts Shopping. Tell whoever owns the feed rather than changing it yourself.
- **Internal links:** "ราคา / ยี่ห้อไหนดี" blog posts should link to the category collections.
- **Blog posts for niche terms** (pet stroller, kids' ride-on suitcase): hand each to its own session, with the facts, keywords and KOL list in the shared notes. Draft, private preview, Poom's yes, publish, check live.

## 5b. Answer engines (AEO)
- Google's AI Overview: `ai_cites` / `ai_cites_us` per query. Being cited depends on clear, factual, crawlable text (spec tables, short direct answers under question H2s, FAQPage) and on being mentioned elsewhere (Shopee listings, Facebook, Decathlon-type retailers were cited beside us for จักรยานไฟฟ้า).
- robots.txt: keep AI search crawlers allowed (OAI-SearchBot, PerplexityBot, Googlebot); training bots (GPTBot, Google-Extended, CCBot) are Poom's call, ask before blocking.
- `/llms.txt` is cheap and harmless but no major engine has said it uses it; don't sell it as a ranking lever.

## 5c. Safe writes (every Shopify write)
1. **Dry run:** list every record and field to change with its before → after value, and the count. Show Poom; write only after his yes.
2. **Rollback file before writing:** `.scratch/seo/<site>/<date>/rollback-<HHMM>.json` = `[{ mutation, id, before: {…}, after: {…} }]`, the full before-values of every field the mutation can touch (for `productUpdate` seo: title AND description).
3. **Write** in batches (variables, never string-built Thai), then **read back** every record and diff against `after`; stop at the first mismatch.
4. **Restore** = run the same mutations with `before`. One command, from the file: say so in the hand-over notes.

## 6. Output
- A private claude.ai artifact (dashboard-style, no prose walls) with:
  - KPIs: clicks, impressions, the number of changes.
  - A ranked opportunity table with volume bars.
  - "Changed today" with live / committed / left tags, and the technical audit table.
  - What's left, ranked by impact.
- A short reply to Poom in terse Thai/English: what's live, what's committed but unpublished, the one decision he needs to make.
- Hand-over notes in the session's shared notes folder: changes, the gotchas hit, and where the rollback note is.
- **6b. Hand-off to /poom-the-blogger:** for each content gap, a file `.scratch/seo/<site>/<date>/blog-<handle>.md` with the head keyword + variants (volume from `queries.csv`), current GSC position and page, the SERP's rival H2s and PAA questions, who buys it and why (survey/intent angles, qualitative), the KOL posts for the product (public links, handles, views), and the product/collection pages it must link to. Start the blog as its own session pointing at that file.
- **All sites:** `--site all` (database only) gives every brand's tables in one run; review the site with the most revenue at stake first, and only spend treg on the sites you'll act on.
- After a publish, check the live pages: FAQPage present, one H1, noindex where intended, the home page still indexable, the GTM tag still there.
