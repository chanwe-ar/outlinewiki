@AGENTS.md

# chanwe-outlinewiki (CHANWE additions to AGENTS.md)

## What this is
CHANWE's fork of [outline/outline](https://github.com/outline/outline), running the team Wiki at `wiki.chanwe.ar`
(sign-in through CHANWE Identity, scope `wiki:access`). **Production does not build the source in this repo**: the
`Dockerfile` starts from the released image `outlinewiki/outline:1.12.0` and patches it at build time. So `app/`,
`server/`, `shared/` and `plugins/` are upstream and changes there never reach production. Runs on the home server
(`stacks/outline`, port 3000, health `/_health`).

## Chanwe layer (the only thing that ships)
- `Dockerfile`: pins the Outline release, copies the layer, runs the patch scripts.
- `docker/configure-outline-release.cjs`: server patches (PKCE S256, verified ID token, `/auth/chanwe.signout`, 7-day sessions). `docker/oidc-identity-profile.cjs` (+ test) verifies the tokens.
- `docker/brand-outline.cjs`: frontend patches (brand colours, fonts, favicon, manifest). `docker/chanwe/`: brand files, copies from `chanwe-brandbook` (do not edit by hand).
- `docker/precompress-assets.cjs`, `docker/slow-buffer-shim.cjs`; `docker/enable-oidc-pkce.cjs` and `oidc-pkce-store.cjs` are legacy and unused.
- Each patch is an exact match and fails the build if Outline changed: bumping the pinned release means re-checking every patch.

## Commands
- Local run of the real image: `docker compose -f docker/compose.local.yml up --build`; health `curl -s http://localhost:3000/_health`; stop with `down -v`. Sign-in needs an Identity client (`OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`).
- Upstream tooling (from AGENTS.md and `Makefile`): `yarn lint`, `yarn format`, `yarn tsc`, `yarn test path/to/file.spec.ts`, `make test`.

## Rules
- The AGENTS.md rule "do not create new markdown files" applies to upstream code; the Chanwe docs in `docs/en` and `docs/es` are kept in both languages. Add a line under Unreleased in `CHANGELOG.md`.
- Deploy: a merge to `main` does **not** deploy this stack. After merging: `ssh apps chanwe-update --infra outline --rebuild`, then check `https://wiki.chanwe.ar/_health`.
- Secrets are env vars named in `.env.example`; never commit values.

## Pointers
- `docs/en/start_here.md`, `docs/en/guide.md`, `docs/ARCHITECTURE.md` (upstream).
- `ELEPHANT.md` for team memory; `graphify-out/GRAPH_REPORT.md` for the code graph (large: query it, do not read it whole).
