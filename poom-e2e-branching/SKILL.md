---
name: poom-e2e-branching
description: Pre-release end-to-end review of PlayerboxOS on a copy of production data, then release and tear down. "start" creates a Supabase branch with production data (e2e-prerelease), applies migrations not yet on main to the branch only, and serves the app on port 3181 for Poom's live review in the Browser pane. "release" type-checks, tests, merges the review's work to main by PR (GitHub Actions runs migrations, Vercel deploys), then deletes the branch and its local keys. Use whenever Poom types /poom-e2e-branching, says "test with production data before release", "spin up the e2e branch", "pre-release check on real data", or, during such a review, "done, release it" / "ship it" / "close the branch". Choose this over poom-git-prod-continue when a Supabase e2e branch is (or should be) running.
---

# poom-e2e-branching

Poom's last check before a PlayerboxOS release: run the app locally against a throwaway **Supabase branch** cloned from production (`--with-data`), let him click through it and comment in the Browser pane while you edit code, then release and delete the branch.

Two things make this risky, and most steps below exist because of them:
- **The branch is a copy of production.** It bills hourly and holds real customer rows, so it must not outlive the review.
- **Production is one typo away.** The branch's parent is production project `<PROD_REF>`. Nothing in this skill may write to it. Production migrations only run from GitHub Actions when a PR merges (repo `CLAUDE.md`).

Fixed values:

| | |
|---|---|
| Repo | `/Users/poomlaupattarakasem/Documents/_Dev/PlayerboxOS` |
| Production (parent) ref | `<PROD_REF>`: never a target. Look it up at the start of each run (below) |
| Branch name | `e2e-prerelease` |
| Launcher | `.scratch/run-branch.mjs` (git-ignored), launch config `e2e-branch`, port 3181 |
| Branch keys | `.scratch/branch.env` (what the launcher reads), `.scratch/branch-raw.env` (CLI output) |

**Finding `<PROD_REF>`:** this skill is public, so the production project ref isn't written here. Before any command, get it two ways and check they agree: the ref of the project named `PlayerboxOS` in `supabase projects list` (or the Supabase MCP `list_projects`), and `PRODUCTION_REF` in `.scratch/run-branch.mjs`. If they differ or either is missing, stop and ask Poom. Use that value wherever `<PROD_REF>` appears below.

**Mode:** no argument or `start` → Start. `release`, or "done / release it / ship it" while a review is running → Release. `status` → just report `supabase branches list --remote=<PROD_REF>` and whether 3181 is up.

**Supabase CLI flags:** CLI 3.x targets a project with `--remote=<ref>`; older versions used `--project-ref <ref>`. If one is refused, check `supabase branches --help` and use the other. Always pass the ref explicitly: never rely on a linked project.

**Keys:** never print a key, cat an env file, or put one in chat or a command line you echo. Read env files only through scripts that print names or true/false. Never read `.env.local` (permission-denied anyway).

---

## Start

1. **Fresh code.** `git fetch origin`. If the checkout's `main` (or the current branch) is behind `origin/main`, tell Poom and fast-forward before starting. Once he tested old screens because `main` was 55 commits behind.

2. **No branch running yet.**
   ```bash
   supabase branches list --remote=<PROD_REF>
   ```
   If `e2e-prerelease` already exists, ask whether to reuse it (skip to step 4) or delete and recreate it. Any other non-default branch: mention it, it's billing too.

3. **Create it** (takes a few minutes; tell Poom it bills hourly from now):
   ```bash
   supabase branches create e2e-prerelease --remote=<PROD_REF> --with-data --size micro --region ap-southeast-1
   ```
   The Supabase MCP `create_branch` gets auto-declined here; use the CLI. If the CLI says not logged in, ask Poom to run `supabase login` himself.

   Wait for it with a bounded loop: run `supabase branches get e2e-prerelease --remote=<PROD_REF> -o json` about every 20 s, at most ~15 minutes, and stop when the status is healthy (`ACTIVE_HEALTHY` / `FUNCTIONS_DEPLOYED`). Use Monitor with an until-loop or a background command with a deadline, never a foreground sleep and never an endless loop. On `MIGRATIONS_FAILED` or timeout, stop and report; offer to delete the branch.

4. **Write the keys** to `.scratch/` without showing them:
   ```bash
   supabase branches get e2e-prerelease --remote=<PROD_REF> -o env > .scratch/branch-raw.env
   ```
   Then build `.scratch/branch.env` with a small node script that reads `branch-raw.env` (values are double-quoted, strip the quotes) and writes exactly:
   ```
   BRANCH_REF=<20-char ref: the first label of SUPABASE_URL's host>
   BRANCH_NAME=e2e-prerelease
   NEXT_PUBLIC_SUPABASE_URL=<SUPABASE_URL>
   SUPABASE_SECRET_KEY=<SUPABASE_SERVICE_ROLE_KEY>
   ```
   The script should print only the ref and "ok", and must exit with an error if the ref is `<PROD_REF>`. Check the ref also appears in `supabase branches list` as `e2e-prerelease`. The launcher repeats this check on every start: it refuses unless `BRANCH_REF` is set, isn't production, and matches the URL's host.

5. **Migrations not yet on `main` → branch only.** List files in `supabase/migrations/` that aren't in `git ls-tree --name-only origin/main supabase/migrations/`. For each, oldest first, apply it to the **branch**:
   - Preferred: Supabase MCP `apply_migration` with `project_id` = the branch ref (never `<PROD_REF>`), `name` = the file's name without timestamp, `query` = file contents.
   - Fallback: `supabase db push --remote=<branch ref> --include-all --dry-run`, check the list is only those files, then without `--dry-run`. Never run `db push` without `--remote=<branch ref>`.
   Before each call, re-read the target ref and confirm it's the branch. If a migration fails, show the error and stop; that's a real bug to fix before release.
   `--with-data` copies storage *records* but not files: if the review needs pictures, upload them to the `catalog-pictures` bucket on the branch (both the path and the `-thumb` path).

6. **Start the server.** Only one `next dev` per folder: if `e2e-live-copy` (3180) or another dev server for this checkout is running, stop it first (`preview_list` / `preview_stop`). Then `preview_start` with name `e2e-branch`. The launcher prints `e2e-branch: database <ref> (branch e2e-prerelease)`; check that line in `preview_logs` matches the branch ref.

7. **Check it's real branch data, not the memory sample.** In a **new tab** (`tabs_create`, Poom drives the main one), open the queue picker or `/waiver/ico-egk`: real locations and a working waiver page mean branch data. The tell of the memory sample is `/waiver/ico-egk` 404 and no locations in the queue picker. Close your test tab when done.

8. **Report:** branch name + ref, migrations applied to it, `http://localhost:3181`, that it **bills hourly and holds customer data**, and that `/poom-e2e-branching release` (or "done, release it") ships and deletes it. The `supabase-branching-status` mod shows a "🟢 Branching on · age · cost" chip under the chat box while any branch exists; its Turn off button deletes a branch too.

## During the review

- **Edits only.** On each comment, make the edit and reply in a line or two. No type-check, commit, push or preview check until Poom says done; hot reload shows him the change.
- **Never test in his tab.** Use your own tab; never leave stubs (patched `window.confirm`, `fetch`, timers) in the tab he uses. A stub left behind once made his drag "not work" for several rounds. Before calling something broken, check `preview_logs` for his own action calls.
- After a big code jump (e.g. a fetch that moved many commits), restart the server: hot reload has left a stale store before (500s).
- New migrations written during the review: add them to `supabase/migrations/` with a timestamp later than the latest on `origin/main`, and apply them to the branch as in Start step 5.

## Release

1. **Checks.** `npx tsc --noEmit -p .` and `npx vitest run` (no lint script exists). Fix failures in files this review touched; report pre-existing ones. Stop if it doesn't build: a broken `main` is live immediately.

2. **Migration timestamps.** `git fetch origin`. If any migration on `origin/main` has a timestamp equal to or later than one of ours, rename ours to a later timestamp (`git mv`), keeping order among ours. This happened before (`…170` taken by main's cctv migration, ours became `…175`).

3. **Commit on a `release/...` branch.** If not already on one, `git switch -c release/<short-topic>` from the current work. Stage only the review's files: compare `git status` with what existed before the review and leave older untracked files alone. Never stage `.claude/launch.json`, `.scratch/`, `.env*` or anything with keys. Commit with a message summarising the review, ending with the attribution line from the session's reminder.

4. **PR and merge.** Push, then `gh pr create --base main` with a summary (what changed, migrations included, that it was reviewed on a production-data branch). Merge it (`gh pr merge --merge`); merging is what approves the migrations, so it's the release itself and needs Poom's "release" as the go-ahead, not a guess. Then watch to the end, without endless polling:
   - GitHub Actions **Migrate** run on `main`: `gh run list --workflow=migrate.yml --branch main --limit 1`, then `gh run watch <id> --exit-status`. If it fails, stop and show the log; production code may be waiting on that schema.
   - Vercel production deploy for the merge commit: commit statuses (`gh api repos/{owner}/{repo}/commits/<sha>/status`) or the Vercel MCP, until ready or error.
   Never use Vercel previews (they crash without production-only env vars).

5. **Tear down.** In this order:
   - `preview_stop` the `e2e-branch` server.
   - Confirm the target: `supabase branches list --remote=<PROD_REF>` shows `e2e-prerelease` with the ref from `.scratch/branch.env`, and it isn't the default/production branch. Then:
     ```bash
     supabase branches delete e2e-prerelease --remote=<PROD_REF>
     ```
     (Add `--yes` if it prompts.) Never pass `<PROD_REF>` as the thing to delete.
   - `rm .scratch/branch.env .scratch/branch-raw.env`.
   - `supabase branches list --remote=<PROD_REF>` again: only the default branch left.

6. **Report:** PR link (markdown link), migrations that ran on production (from the Migrate log), the production deploy state, and that the branch is deleted and its keys removed. If anything failed after merge, say exactly what and leave the branch alone only if Poom wants to debug on it (remind him it still bills).

If Poom abandons the review without releasing, still do step 5 (tear down) once he agrees.

---

## Why the launcher looks the way it does

`.scratch/run-branch.mjs` exists because simpler ways failed:
- `/bin/bash` in `launch.json` can't read `~/Documents` (macOS privacy), and `node --env-file` is refused inside `NODE_OPTIONS`, so a node script loads `branch.env` itself.
- `.env.local` sets `PBOS_STORE=memory` and Next fills any **missing** key from it. So the launcher **sets** values, never deletes them: `PBOS_STORE=supabase`, `PBOS_CATALOG_SNAPSHOT=""`, `PBOS_DEV_USER=admin@example.test:admin`. The first run silently used the memory sample because a key was deleted instead of set.
- `instrumentation.ts` loads Bitwarden and overwrites env, which would put production's database back. So `BWS_*` are set to `""`.
- `LARK_APP_ID/SECRET` and every `LARK_FRONTLINE_*` are set to `""` so tests can't post to real Lark.

If the launcher is missing or a new env var needs blanking, edit `.scratch/run-branch.mjs` (git-ignored) and keep the production refusal.
