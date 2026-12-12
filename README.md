# claude-skill-poom

Poom's personal Claude Code skills.

| Skill | What it does |
|---|---|
| [poom-e2e-branching](poom-e2e-branching/SKILL.md) | Pre-release check of PlayerboxOS on a Supabase branch with a copy of production data, then release by PR and delete the branch. |
| [poom-seo-review](poom-seo-review/SKILL.md) | SEO review and fixes for a Shopify store in its local language, ranked by revenue: Search Console, keyword volumes, technical audit, titles, FAQ, schema and alt text for every image. |
| [poom-vdo-long-to-short](poom-vdo-long-to-short/SKILL.md) | Cut a long YouTube review into Thai-captioned 9:16 shorts, one topic each, with tracked crops, KOL B-roll and an animated promo end card. |
| [poom-the-blogger](poom-the-blogger/SKILL.md) | Write, illustrate and publish an SEO blog post on a Shopify store from creator (KOL) clips, buyer data and search demand, with a drawn cover, as a draft that waits for approval. |

## Install

Clone, then link each skill into `~/.claude/skills/`:

```bash
git clone https://github.com/lover40x/claude-skill-poom.git
ln -s "$PWD/claude-skill-poom/poom-e2e-branching" ~/.claude/skills/poom-e2e-branching
ln -s "$PWD/claude-skill-poom/poom-seo-review" ~/.claude/skills/poom-seo-review
ln -s "$PWD/claude-skill-poom/poom-vdo-long-to-short" ~/.claude/skills/poom-vdo-long-to-short
ln -s "$PWD/claude-skill-poom/poom-the-blogger" ~/.claude/skills/poom-the-blogger
```

poom-seo-review and poom-the-blogger expect a MarketingOS-style data source and a Shopify Admin connector; swap in your own store, tables and keys.
