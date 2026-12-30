"use strict";

const fs = require("node:fs");
const path = require("node:path");

const version = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
if (version !== "1.14.1") {
  throw new Error(`Expected Outline 1.14.1, received ${version}`);
}

// Assert exact matches so an upstream change cannot silently bypass the adapter.
const target = path.resolve("build/plugins/oidc/server/auth/oidcRouter.js");
let source = fs.readFileSync(target, "utf8");
const replacements = [
  [
    "new _passport1.StateStore(endpoints.pkce)",
    "new _passport1.StateStore(true)",
  ],
  ["pkce: endpoints.pkce ?? false", 'pkce: "S256"'],
  [
    'const profile = await (0, _passport1.request)(usePostMethod.includes(endpoints.userInfoURL) ? "POST" : "GET", endpoints.userInfoURL, accessToken);',
    'const profile = await require("../../../../../docker/oidc-identity-profile.cjs").identityProfile(params.id_token, accessToken);',
  ],
];
for (const [before, after] of replacements) {
  if (source.split(before).length !== 2) {
    throw new Error(`Unexpected Outline 1.14.1 OIDC implementation: ${before}`);
  }
  source = source.replace(before, after);
}
fs.writeFileSync(target, source);

// Signing out of Espacios signs out of every CHANWE app: Espacios calls each
// app's local sign-out after CHANWE Identity has ended its session. Outline's
// own sign-out is a CSRF-protected API call, so this adds a plain GET that does
// what auth.delete does (no Identity round trip): it rotates the user's JWT
// secret, so a copied session token stops working too, and clears the cookies.
const authRouter = path.resolve("build/server/routes/auth/index.js");
const signoutAnchor = 'router.get("/redirect", ';
let authSource = fs.readFileSync(authRouter, "utf8");
if (authSource.split(signoutAnchor).length !== 2) {
  throw new Error(`Unexpected Outline 1.14.1 auth router: ${signoutAnchor}`);
}
authSource = authSource.replace(
  signoutAnchor,
  `router.get("/chanwe.signout", async (ctx) => {
    const token = ctx.cookies.get("accessToken");
    if (token) {
        try {
            const { user } = await require("../../utils/jwt").getUserForJWT(token, ["session"]);
            await user.rotateJwtSecret({});
        } catch {
            // An expired or unknown token has no session left to revoke.
        }
    }
    ctx.cookies.set("accessToken", "", { sameSite: "lax", expires: new Date(0) });
    ctx.cookies.set("sessions", "", { expires: new Date(0) });
    ctx.set("Cache-Control", "no-store");
    ctx.status = 204;
});
// Chanwines: the signed-in person's Identity subject, for Umami (docker/chanwe-subject.cjs).
router.get("/chanwe.subject", require("../../../../docker/chanwe-subject.cjs").subjectHandler({
    models: _models,
    getUserForJWT: (token, kinds) => require("../../utils/jwt").getUserForJWT(token, kinds),
}));
${signoutAnchor}`
);
// The subject route reads Outline's models through the router's own import.
if (!authSource.includes('const _models = require("../../models");')) {
  throw new Error("Unexpected Outline 1.14.1 auth router: no _models import");
}
fs.writeFileSync(authRouter, authSource);

// Sessions last at most 7 days, like every CHANWE app (Outline's default is 3
// months). Since 1.14 the session token and its cookie take their expiry from
// Team.getSessionExpiresAt; only its default return changes. The team setting
// that would do this is a paid entitlement and is left alone (ELEPHANT.md).
const teamModel = path.resolve("build/server/models/Team.js");
let teamSource = fs.readFileSync(teamModel, "utf8");
const sessionLength = /return \(0,\s*[\w$]+\.addMonths\)\(issuedAt,\s*3\);/g;
const sessionLengthMatches = teamSource.match(sessionLength) || [];
if (sessionLengthMatches.length !== 1) {
  throw new Error(`Unexpected Outline 1.14.1 session length: ${sessionLengthMatches.length} matches`);
}
teamSource = teamSource.replace(
  sessionLength,
  "return new Date(issuedAt.getTime() + 7 * 24 * 60 * 60 * 1000);"
);
fs.writeFileSync(teamModel, teamSource);

// One sign-in (Ale, 2026-12-30): the Wiki offers CHANWE Identity alone, so its sign-in page never stops at a choice:
// with a single OIDC provider Outline goes straight to it. Slack and passkeys had put a page in between. Only the list
// changes: Slack's integration (posts, search, linked accounts) stays.
const authHelper = path.resolve("build/server/models/helpers/AuthenticationHelper.js");
const providersAnchor = "static async providersForTeam(team) {";
let helperSource = fs.readFileSync(authHelper, "utf8");
if (helperSource.split(providersAnchor).length !== 2) {
  throw new Error(`Unexpected Outline 1.14.1 sign-in providers: ${providersAnchor}`);
}
helperSource = helperSource.replace(
  providersAnchor,
  `${providersAnchor}
        return AuthenticationHelper.providers.filter((hook)=>hook.value.id === "oidc");`
);
fs.writeFileSync(authHelper, helperSource);
