// Poom runs this himself (Claude may not read .env.local): copies PlayerboxOS's HUB_API_KEY (and HUB_API_URL, if set)
// from Bitwarden into .scratch/branch.env, which the e2e-branch launcher loads. Without it the review server has no
// hub key (the launcher blanks Bitwarden so production's database can't come back), and POSPOS bills, locations,
// catalog and assets fail. Prints names only. Deleted with branch.env when the branch is torn down.
//
// From the PlayerboxOS checkout:  node ~/.claude/skills/poom-e2e-branching/scripts/add-hub-key.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const branchEnv = ".scratch/branch.env";
if (!existsSync(".env.local") || !existsSync(branchEnv)) { console.error("run from the PlayerboxOS checkout, after the branch is started (.scratch/branch.env exists)"); process.exit(1); }
const parse = (text) => Object.fromEntries(text.split("\n").map((l) => l.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim().replace(/^(["'])(.*)\1$/, "$2")]));
const local = parse(readFileSync(".env.local", "utf8"));
const token = local.BWS_ACCESS_TOKEN, project = local.BWS_PROJECT_ID;
if (!token || !project) { console.error(`missing in .env.local: ${["BWS_ACCESS_TOKEN", "BWS_PROJECT_ID"].filter((k) => !local[k]).join(", ")}`); process.exit(1); }

// The desktop app's PATH may lack Homebrew's folders (the branching chip's key button runs this from there).
const bws = ["/opt/homebrew/bin/bws", "/usr/local/bin/bws"].find((p) => existsSync(p)) ?? "bws";
const out = execFileSync(bws, ["secret", "list", project, "--output", "json"], { env: { ...process.env, BWS_ACCESS_TOKEN: token }, encoding: "utf8" });
const wanted = ["HUB_API_KEY", "HUB_API_URL"];
const found = JSON.parse(out).filter((s) => wanted.includes(s.key) && s.projectId === project);
if (!found.some((s) => s.key === "HUB_API_KEY")) { console.error("HUB_API_KEY not found in PlayerboxOS's Bitwarden project"); process.exit(1); }

const kept = readFileSync(branchEnv, "utf8").split("\n").filter((l) => l && !wanted.some((k) => l.startsWith(`${k}=`)));
writeFileSync(branchEnv, [...kept, ...found.map((s) => `${s.key}=${s.value}`)].join("\n") + "\n", { mode: 0o600 });
console.log(`added to branch.env: ${found.map((s) => s.key).join(", ")}`);
