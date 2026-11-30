---
name: poom-e2e-branching
description: Pre-release end-to-end review of PlayerboxOS on a copy of production data, then release and tear down. "start" creates a Supabase branch with production data (e2e-prerelease), applies migrations not yet on main to the branch only, copies catalog pictures, and serves the app on port 3181 for Poom's live review. "share" makes it public for his team behind a fresh password (Tailscale Funnel → password gate), "unshare" closes it and deletes the password. "release" type-checks, tests, merges the review's work to main by PR (GitHub Actions runs migrations, Vercel deploys), then deletes the branch and every temporary key. "stop" tears down without releasing. Use whenever Poom types /poom-e2e-branching, says "test with production data before release", "spin up the e2e branch", "pre-release check on real data", "make it public / share with the team / turn sharing on/off", or, during such a review, "done, release it" / "ship it" (release) or "close the branch" / "stop the branch" / "abandon it" (stop). Choose this over poom-git-prod-continue when a Supabase e2e branch is (or should be) running.
---

# poom-e2e-branching

Poom's last check before a PlayerboxOS release: run the app locally against a throwaway **Supabase branch** cloned from production (`--with-data`), let him (and, when shared, his team) click through it and comment while you edit code, then release and delete the branch.

Two things make this risky, and most steps below exist because of them:
- **The branch is a copy of production.** It bills hourly and holds real customer rows, so it must not outlive the review, and it is never public without a password.
- **Production is one typo away.** The branch's parent is production project `<PROD_REF>`. Nothing in this skill may write to it. Production migrations only run from GitHub Actions when a PR merges (repo `CLAUDE.md`).

Fixed values:

| | |
|---|---|
| Repo | `/Users/poomlaupattarakasem/Documents/_Dev/PlayerboxOS` |
| Production (parent) ref | `<PROD_REF>`: never a target. Look it up at the start of each run (below) |
| Branch name | `e2e-prerelease` |
| Launcher | `.scratch/run-branch.mjs` (git-ignored), launch config `e2e-branch`, port 3181 |
| Branch keys | `.scratch/branch.env` (what the launcher reads; also gets the hub key), `.scratch/branch-raw.env` (CLI output) |
| Share gate | `scripts/share-gate.mjs` in this skill, port 3182; password in `.scratch/share-password.txt` |
| Hub key | `scripts/add-hub-key.mjs` in this skill: **Poom runs it**, never Claude |
| Pictures copy | `.scratch/catalog-pictures/` (git-ignored, deleted at teardown) |

`<SKILL>` below means this skill's folder, `~/.claude/skills/poom-e2e-branching`.

**Finding `<PROD_REF>`:** this skill is public, so the production project ref isn't written here. Before any command, get it two ways and check they agree: the ref of the project named `PlayerboxOS` in `supabase projects list -o json` (the CLI prints a line before the JSON; parse from the first `[`), and `PRODUCTION_REF` in `.scratch/run-branch.mjs`. If they differ or either is missing, stop and ask Poom. Use that value wherever `<PROD_REF>` appears below.

**Mode:** no argument or `start` → Start. `key-loaded` → Hub key loaded (sent by the chip's **Load hub key** button after it ran). `share` (or "make it public", "share with the team", "turn sharing on", or the chip's **Share publicly**) → Share on. `unshare` ("turn sharing off", "close the link", or the chip's **Stop sharing**) → Share off. `release`, or "done / release it / ship it" while a review is running → Release. `stop`, or "close / stop / abandon the branch" → Stop (tear down, no release). `status` → report `supabase branches list --remote=<PROD_REF>`, whether 3181 and 3182 are up, and `tailscale funnel status`.

The `supabase-branching-status` mod (chip under the chat box; source `~/Documents/_Dev/claude-mod-supabase branching`) has a button for each mode, set in `~/.claude/settings.json` → `pluginConfigs` → its `options`: **Start a branch** runs `start`, **Turn off** runs `stop` (after asking Poom), **Share publicly** / **Stop sharing** run `share` / `unshare` while a branch is running, and **Load hub key** runs `scripts/add-hub-key.mjs` itself, on Poom's press, then sends `key-loaded`. A run that comes from a button is Poom's go-ahead for that mode only: never for Release. With no branch running, its Share button is still **Share a port**, a bare `tailscale funnel --bg <port>` with no gate: if `tailscale funnel status --json` ever shows a `Proxy` of `http://127.0.0.1:3181`, run `tailscale funnel reset` at once and tell Poom (on 2026-11-29 a Funnel to an empty port 5321 appeared mid-review and teammates got 502s).

**Tailscale:** Funnel is a public link and every visitor is signed in as the dev admin. Fine on 3180 (memory store, no customer data). **Never point Funnel at 3181 directly**: the branch holds real customer rows. Public sharing of the branch goes only through the password gate on 3182 (Share on). Check with `tailscale funnel status --json` (a `Proxy` of `http://127.0.0.1:<port>`; `AllowFunnel` true means public).

**Supabase CLI:** CLI 3.x targets a project with `--remote=<ref>`; older versions used `--project-ref <ref>`. If one is refused, check `supabase branches --help` and use the other. Always pass the ref explicitly: never rely on a linked project. In agent mode, `branches create` and `branches delete` refuse with `HostedMutationConsentRequiredError` unless given `--yes`: Poom's `start` / `stop` / `release` is the consent for that one command, so add `--yes` to it (and only to it).

**Keys:** never print a key or password, cat an env file, or put one in chat or a command line you echo. Read env files only through scripts that print names or true/false. Never read `.env.local`, not even through a script or the launcher (permission-denied; the auto-mode classifier also refused a launcher that read it on 2026-11-29). Anything that needs `.env.local` is a command Poom runs himself.

---

## Start

1. **Fresh code.** `git fetch origin`. If the checkout's `main` (or the current branch) is behind `origin/main`, tell Poom and fast-forward before starting. Once he tested old screens because `main` was 55 commits behind. If his uncommitted edits block the fast-forward, `git stash push -- <those files>`, fast-forward, `git stash pop`; on a conflict keep both sides (usually two Inbox entries in `docs/brainstorm.md`), then `git restore --staged` and `git stash drop`.

2. **No branch running yet.**
   ```bash
   supabase branches list --remote=<PROD_REF>
   ```
   If `e2e-prerelease` already exists, ask whether to reuse it (skip to step 4) or delete and recreate it. Any other non-default branch: mention it, it's billing too.

3. **Create it** (takes about 4 minutes; tell Poom it bills hourly from now):
   ```bash
   supabase branches create e2e-prerelease --remote=<PROD_REF> --with-data --size micro --region ap-southeast-1 --yes
   ```
   Parse the JSON after the `Target:` line: an `_tag: "Error"` means nothing was created. The Supabase MCP `create_branch` gets auto-declined here; use the CLI. If the CLI says not logged in, ask Poom to run `supabase login` himself.

   Wait with a bounded background loop: `supabase branches list --remote=<PROD_REF>` (JSON after the `Target:` line) about every 20 s, at most ~15 minutes, until `e2e-prerelease` is `FUNCTIONS_DEPLOYED` with `preview_project_status` `ACTIVE_HEALTHY`. (`branches get` by name 404s while it is creating.) Never a foreground sleep, never an endless loop. On `*FAILED*` or timeout, stop and report; offer to delete the branch.

4. **Write the keys** to `.scratch/` without showing them:
   ```bash
   supabase branches get e2e-prerelease --remote=<PROD_REF> -o env > .scratch/branch-raw.env
   ```
   Then build `.scratch/branch.env` (mode 0600) with a small node script that reads `branch-raw.env` (values are double-quoted, strip the quotes) and writes exactly:
   ```
   BRANCH_REF=<20-char ref: the first label of SUPABASE_URL's host>
   BRANCH_NAME=e2e-prerelease
   NEXT_PUBLIC_SUPABASE_URL=<SUPABASE_URL>
   SUPABASE_SECRET_KEY=<SUPABASE_SERVICE_ROLE_KEY>
   ```
   The script prints only the ref and "ok", and exits with an error if the ref is `<PROD_REF>`. Check the ref matches the one `create` returned for `e2e-prerelease`. The launcher repeats this check on every start.

5. **Hub key: Poom presses one button.** The launcher blanks Bitwarden (it would put production's database back), so without this the server has no `HUB_API_KEY` and POSPOS bills, locations, catalog and assets fail with "PlayerboxOS has no hub API key yet". Ask him to open the branching chip under the chat box and press **Load hub key** (it shows while a branch runs). It runs `scripts/add-hub-key.mjs` as him, toasts `added to branch.env: …HUB_API_KEY`, and sends `/poom-e2e-branching key-loaded`, which is your cue to restart the server (Hub key loaded, below). Without the mod, he runs it in a terminal instead and says "done":
   ```bash
   cd /Users/poomlaupattarakasem/Documents/_Dev/PlayerboxOS && node ~/.claude/skills/poom-e2e-branching/scripts/add-hub-key.mjs
   ```
   Never press the button for him or run the script yourself (it reads `.env.local`). Ask in the same message as step 8's server start, then do steps 6–7 while he does. With the key the review server only reads from the hub; the one hub write (AI usage log, `POST /v1/ai-calls`) is a Vercel cron that doesn't run locally.

6. **Migrations not yet on `main` → branch only.** List files in `supabase/migrations/` that aren't in `git ls-tree --name-only origin/main supabase/migrations/`. For each, oldest first, apply it to the **branch**:
   - Preferred: Supabase MCP `apply_migration` with `project_id` = the branch ref (never `<PROD_REF>`), `name` = the file's name without timestamp, `query` = file contents.
   - Fallback: `supabase db push --remote=<branch ref> --include-all --dry-run`, check the list is only those files, then without `--dry-run`. Never run `db push` without `--remote=<branch ref>`.
   Before each call, re-read the target ref and confirm it's the branch. If a migration fails, show the error and stop; that's a real bug to fix before release.

7. **Copy the catalog pictures (always).** `--with-data` copies storage *records* but not files, so every machine and pack picture is a broken image (signed URLs answer 400). Download from production (read only), then upload to the branch only:
   ```bash
   mkdir -p .scratch/catalog-pictures && supabase storage cp -r ss:///catalog-pictures .scratch/catalog-pictures --remote=<PROD_REF> --experimental -j 4
   ```
   Then from `.scratch/catalog-pictures/catalog-pictures`, for each top folder (today `nickname` and `pack`; list them with `supabase storage ls ss:///catalog-pictures/ --remote=<PROD_REF> --experimental`):
   ```bash
   supabase storage cp -r <folder> ss:///catalog-pictures/ --remote=<branch ref> --experimental -j 4 --yes
   ```
   Before the upload, check `<branch ref>` isn't `<PROD_REF>` and matches `BRANCH_REF` in `branch.env`. Report the counts (2026-11-29: 44 + 70 = 114 files).

8. **Start the server, right after step 4, without asking.** Poom's `start` already asks for the local server: as soon as `branch.env` is written, start it, before the hub key, migrations and pictures (they land live; the hub key needs one restart). Don't wait for him to say "start local host". Only one `next dev` per folder. If another dev server for this checkout runs (`preview_list`, or `lsof -nP -iTCP:3180 -sTCP:LISTEN` for one another session started), stop it. Before stopping 3180, check Tailscale: if Funnel or Serve proxies `127.0.0.1:3180`, tell Poom the teammates' link stops working now and run `tailscale funnel reset`. Then `preview_start` with name `e2e-branch`. Until the hub key is in, POSPOS bills, locations, catalog and assets show "no hub API key"; say so when you start it. Check `preview_logs` shows `e2e-branch: database <branch ref> (branch e2e-prerelease)`.

9. **Check it, in your own new tab** (`tabs_create`; Poom drives the main one), then close it. Run the first, second and fourth checks once steps 7–8 are done; the bills check waits for the hub key (Hub key loaded):
   - `/waiver/ico-egk` loads (the memory sample 404s there): branch data.
   - On `/tha/entertainment/timer`, every `img` from `supabase.co` has `naturalWidth > 0`: pictures.
   - Press รีเฟรช in "บิลจาก POSPOS": today's bills appear, no red "no hub API key" toast: hub key.
   - A count button (e.g. adults "3") turns selected when clicked: the page hydrated.

10. **Report:** branch name + ref, migrations applied, pictures copied, hub key loaded, `http://localhost:3181`, that it **bills hourly and holds customer data**, that `/poom-e2e-branching share` makes it public for the team behind a password, and that `release` ships and deletes it / `stop` deletes it. The `supabase-branching-status` mod shows a "🟢 Branching on · age · cost" chip while any branch exists.

## Hub key loaded

Sent by the chip's **Load hub key** after `add-hub-key.mjs` succeeded (or Poom says he ran it). Check, printing names only, that `.scratch/branch.env` now has `HUB_API_KEY`. Then restart the `e2e-branch` server (it normally already runs from Start step 8; if not, just start it) (`preview_stop`, `preview_start` name `e2e-branch`; a running gate and Funnel stay up) and check `preview_logs` shows the branch ref. Then, in your own tab, press รีเฟรช under "บิลจาก POSPOS" on `/tha/entertainment/timer` and report that bills load.

## Share on (public link with a fresh password)

Only while the branch server is up on 3181.

1. **Start the gate** in the background from the repo (it writes a new password to `.scratch/share-password.txt` on every start):
   ```bash
   cd /Users/poomlaupattarakasem/Documents/_Dev/PlayerboxOS && exec node ~/.claude/skills/poom-e2e-branching/scripts/share-gate.mjs
   ```
   If a gate already runs on 3182, stop it first (`pkill -f share-gate.mjs`); the new start makes a new password.
2. **Point Funnel at the gate:** `tailscale funnel reset`, then `tailscale funnel --bg 3182`. Check `tailscale funnel status --json`: the only `Proxy` is `http://127.0.0.1:3182`.
3. **Check over the public URL** (`https://<host>.ts.net`, from the status), with a node or curl script that reads the password file and prints only status codes:
   - a `GET` with `Accept: text/html` and no cookie shows the login form (contains `__gate/login`);
   - `POST /__gate/login` with the password → 303 and a `pbos_e2e_gate` cookie; a wrong password → 401;
   - `GET /tha/entertainment/timer` with the cookie → 200;
   - a websocket handshake to `/_next/hmr?id=t` with the cookie (raw TLS socket; curl hangs on it) → `101 Switching Protocols`. Without that the page renders but nothing is clickable.
4. **Send Poom the password**: `SendUserFile` with `.scratch/share-password.txt`, `status: "proactive"`, caption with the public URL. Never type the password into chat. Tell him: open the URL, enter the password (no user name), it is remembered for 7 days per browser; everyone acts as the same dev admin; a reload fixes a page frozen from before.

## Share off

1. `tailscale funnel reset`; check `tailscale funnel status` says `No serve config`.
2. `pkill -f share-gate.mjs` (on SIGTERM the gate deletes its password file). Then `rm -f .scratch/share-password.txt` in case it was killed hard, and check 3182 is down.
3. Report: link closed, password deleted. The branch keeps running for Poom on `http://localhost:3181`.

## During the review

- **Edits only.** On each comment, make the edit and reply in a line or two. No type-check, commit, push or preview check until Poom says done; hot reload shows him (and the shared link) the change.
- **Never test in his tab.** Use your own tab; never leave stubs (patched `window.confirm`, `fetch`, timers) in the tab he uses. Before calling something broken, check `preview_logs` for his own action calls.
- **A page that renders but where nothing can be clicked** is a page that never hydrated: in Turbopack dev it waits for the `/_next/hmr` websocket. Through Funnel that means the gate refused the socket; check step 3 of Share on.
- After a big code jump (e.g. a fetch that moved many commits), restart the server: hot reload has left a stale store before (500s). Restarting keeps the hub key (it is in `branch.env`) and the shared link (the gate keeps running).
- New migrations written during the review: add them to `supabase/migrations/` with a timestamp later than the latest on `origin/main`, and apply them to the branch as in Start step 6.
- PlayerboxOS never creates a location: the picker lists the hub's entertainment locations, and live bills need the hub to map a POSPOS account to that location. A test store (e.g. POSPOS store 10) needs a hub change first.

## Release

1. **Checks.** `npx tsc --noEmit -p .` and `npx vitest run` (no lint script exists). Fix failures in files this review touched; report pre-existing ones. Stop if it doesn't build: a broken `main` is live immediately.

2. **Migration timestamps.** `git fetch origin`. If any migration on `origin/main` has a timestamp equal to or later than one of ours, rename ours to a later timestamp (`git mv`), keeping order among ours. This happened before (`…170` taken by main's cctv migration, ours became `…175`).

3. **Commit on a `release/...` branch.** If not already on one, `git switch -c release/<short-topic>` from the current work. Stage only the review's files: compare `git status` with what existed before the review and leave older untracked files alone. Never stage `.claude/launch.json`, `.scratch/`, `.env*` or anything with keys. Commit with a message summarising the review, ending with the attribution line from the session's reminder.

4. **PR and merge.** Push, then `gh pr create --base main` with a summary (what changed, migrations included, that it was reviewed on a production-data branch). Merge it (`gh pr merge --merge`); merging is what approves the migrations, so it's the release itself and needs Poom's "release" as the go-ahead, not a guess. Then watch to the end, without endless polling:
   - GitHub Actions **Migrate** run on `main`: `gh run list --workflow=migrate.yml --branch main --limit 1`, then `gh run watch <id> --exit-status`. If it fails, stop and show the log; production code may be waiting on that schema.
   - Vercel production deploy for the merge commit: commit statuses (`gh api repos/{owner}/{repo}/commits/<sha>/status`) or the Vercel MCP, until ready or error.
   Never use Vercel previews (they crash without production-only env vars).

5. **Tear down.** In this order:
   - **Sharing:** if Funnel or Serve proxies `127.0.0.1:3181` or `:3182`, `tailscale funnel reset`. Stop the gate (`pkill -f share-gate.mjs`).
   - `preview_stop` the `e2e-branch` server.
   - Confirm the target: `supabase branches list --remote=<PROD_REF>` shows `e2e-prerelease` with the ref from `.scratch/branch.env`, and `is_default` false. Then:
     ```bash
     supabase branches delete e2e-prerelease --remote=<PROD_REF> --yes
     ```
     Never pass `<PROD_REF>` as the thing to delete.
   - **Every temporary key and copy:** `rm .scratch/branch.env .scratch/branch-raw.env` (this also removes the hub key), `rm -f .scratch/share-password.txt`, and the pictures with `find .scratch/catalog-pictures -type f -delete && find .scratch/catalog-pictures -depth -type d -empty -delete` (`rm -rf` is refused here).
   - Check: `supabase branches list --remote=<PROD_REF>` shows only the default branch; ports 3181 and 3182 are down; `tailscale funnel status` says `No serve config`; none of those `.scratch` files is left.

6. **Report:** PR link (markdown link), migrations that ran on production (from the Migrate log), the production deploy state, and that the branch is deleted, the public link closed and every temporary key removed. If anything failed after merge, say exactly what and leave the branch alone only if Poom wants to debug on it (remind him it still bills).

If Poom abandons the review without releasing, still do step 5 (tear down) once he agrees.

## Stop

Tear down without releasing: `/poom-e2e-branching stop`, the mod's **Turn off** (it asked Poom already), or "close / abandon the branch". Nothing is committed, pushed or merged, and no migration reaches production.

1. **Say what is left unreleased.** If `git status` shows edits made during the review, list them in a line: they stay in the working tree, uncommitted. Don't commit or stash them.
2. **Tear down** exactly as Release step 5 (sharing, server, branch delete with its checks, keys and copies, final checks).
3. **Report:** branch deleted, keys and password removed, server and gate stopped, Tailscale state, and any unreleased edits. Offer, don't do: start `e2e-live-copy` (3180) again, and if teammates were using the Funnel link, `tailscale funnel --bg 3180`.

---

## Why the launcher looks the way it does

`.scratch/run-branch.mjs` exists because simpler ways failed:
- `/bin/bash` in `launch.json` can't read `~/Documents` (macOS privacy), and `node --env-file` is refused inside `NODE_OPTIONS`, so a node script loads `branch.env` itself. Every key in `branch.env` (including the hub key from step 5) goes to the server.
- `.env.local` sets `PBOS_STORE=memory` and Next fills any **missing** key from it. So the launcher **sets** values, never deletes them: `PBOS_STORE=supabase`, `PBOS_CATALOG_SNAPSHOT=""`, `PBOS_DEV_USER=admin@example.test:admin`. The first run silently used the memory sample because a key was deleted instead of set.
- `instrumentation.ts` loads Bitwarden and overwrites env, which would put production's database back. So `BWS_*` are set to `""`, which is also why the hub key needs its own step.
- `LARK_APP_ID/SECRET` and every `LARK_FRONTLINE_*` are set to `""` so tests can't post to real Lark.

If the launcher is missing or a new env var needs blanking, edit `.scratch/run-branch.mjs` (git-ignored) and keep the production refusal.

## Why the share gate looks the way it does

- Tailscale Funnel has no login of its own, and the dev server signs every visitor in as admin, so a gate is the only thing between the public URL and customer rows.
- A password page and cookie, not HTTP basic auth: on 2026-11-29 basic auth let pages load but Edge didn't send it on the `/_next/hmr` websocket, the gate refused the socket, and the counter rendered with nothing clickable.
- A new password on every Share on, deleted on Share off and teardown, so a password sent to the team never outlives the share.
