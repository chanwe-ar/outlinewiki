# ELEPHANT — what every session in outlinewiki must remember

One dated line per decision, trap or new way of working. `[!!]` = everyone must know it.

[!!] 2026-11-15 19:03 : This repo is public: no chanwe-brand format files (Typst, Lua, report assets) ever come here. The Wiki's PDF export lives in chanwe-publish/render; this repo only carries the menu script docker/chanwe/static/chanwe-export.js — @alejandro.abraham
[!!] 2026-11-15 19:03 : Never patch Outline's plan/licence checks (PlanHelper, teamHasEntitlement, Team.plan, "community edition" guards): bypassing them ends the licence. Build features beside Outline instead — @alejandro.abraham
2026-11-15 19:03 : chanwe-export.js reads Outline 1.12 menu items by their MenuLabel (the item text carries a ".md"/".html" hint) and ignores menus opened from #sidebar; its DOM test needs jsdom on NODE_PATH — @alejandro.abraham
2026-11-15 19:03 : Deploying the Wiki is `ssh apps chanwe-update --infra outline --rebuild`; plain `--infra outline` only refreshes base images and leaves /srv/src/outline where it was — @alejandro.abraham
2026-11-15 19:03 : gh in this fork defaults to upstream outline/outline: pass --repo chanwe-ar/outlinewiki (or keep `gh repo set-default`) for every PR — @alejandro.abraham
[!!] 2026-11-23 10:25 : No auto deployment (S24): merging deploys nothing; deploy by hand once per round with ssh apps chanwe-update --deploy (the Wiki still needs chanwe-update --infra outline --rebuild) — @alejandro.abraham
[!!] 2026-11-16 08:40 : trap: image = Outline release + docker/*.cjs patches; edits to server/ or app/ never ship (robots.ts + Login.tsx edit of 11-15 did nothing, reverted). robots policy lives in docker/chanwe-robots.cjs — @alejandro.abraham
2026-12-08 12:00 : The PR gate (.forgejo/workflows/gate.yml) runs inside outlinewiki/outline:<pinned> and replays the Dockerfile with .forgejo/scripts/replay-dockerfile.cjs (no Docker daemon in jobs). Bumping the Dockerfile's FROM means bumping both image lines in gate.yml (the replay fails otherwise); a new Dockerfile instruction kind must be taught to the replay — @alejandro.abraham
2026-12-30 : Outline redirects by itself only when the sign-in page offers ONE provider: AuthenticationHelper.providersForTeam is patched to `oidc` alone (docker/configure-outline-release.cjs). Slack stays connected for its integration, never offered for sign-in — @claude
