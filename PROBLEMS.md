# Session Problems & Solutions

> **Single source of truth for problems encountered while building this documentation** (human or AI-assisted sessions) and their fixes. `AGENTS.md` references this file but does not duplicate it. Decisions (what & why) live in [`DECISIONS.md`](DECISIONS.md).

When a session detects a problem, it must not recur:

1. **Lintable** → add an automated guard in `linter/tests/` (runs in the CI via `node --test linter/tests/*.test.js`) and add a row to the table below.
2. **Not lintable** → document the rule in a subsection below.

## Automated guards

| Problem seen in past sessions                      | Guard                                                       |
| -------------------------------------------------- | ----------------------------------------------------------- |
| Changelog FR/EN drift (missing/misplaced entries)  | `linter/tests/changelog-sync.test.js`                       |
| Changelog entries about site UI / meta / tooling   | `linter/tests/changelog-scope.test.js`                      |
| Changelog JSON reformatted (component-array style flip-flops between contributors) | `linter/tests/changelog-format.test.js` (`--fix` available) |
| Doc pages deleted without SEO redirect or changelog "removed" entry | `linter/tests/page-deletion.test.js`                       |
| UI labels drifting from the glossary (src/, sidebars.ts) | `linter/tests/ui-terminology.test.js`                 |
| Theme i18n overrides hardcoding dynamic values (stale footer copyright year) | `linter/tests/theme-i18n-overrides.test.js` |
| i18n parity / French text leaking into EN pages    | `linter/tests/parity.test.js`, `linter/tests/french-residuals.test.js` |
| Last-updated-date test flaky around UTC midnight (test lookahead built from `Date.now()` straddling two UTC dates) | Fixed in `linter/tests/last-updated-date.test.js` — the "tomorrow" fixture is derived from UTC midnight + 26h |
| Search: REQUIRED clause on an index-removed stopword (`"base de données"`, `"mot de passe"`, `pare-feu`…) voids the whole lunr query → 0 results; a stopword lookup key in the synonym `TOKEN_INDEX` fired unrelated synonym queries on nearly every French input | `linter/tests/search.test.js` (quoted-phrase/synonym stopword regression) + `scripts/validate-search-synonyms.js` (post-build, wired after `yarn build`) — the parser drops stopwords from REQUIRED word lists and normalizes synonym members through the index tokenizer |
| Walkthrough coachmark painting over the sticky doc title on scroll (tip z-index escaping to the root stacking context — DOC-669) | `linter/tests/walkthrough-stacking.test.js` (source pins: `isolation: isolate` on `.wrap`, tip keeps a local z-index, sticky title keeps sticky/z-index/opaque background) |
| Multiple unit commits piling up in one PR          | Not lintable — see "One commit per Pull Request" below      |
| Guide commands claimed as "validated end to end" but never run as published (PR #42 review) | Not lintable — see "Guide commands must be executed as published" below |
| `git add -A` in a git worktree with a linked `node_modules` commits the symlink — CI dies with `EEXIST: mkdir node_modules` on `yarn install` | Not lintable — see "Never commit the worktree `node_modules` symlink" below |
| Static OpenAPI mirror (`static/files/openapi.yaml`) drifting from the live spec — a stale mirror made live endpoints look undocumented | Not lintable — see "Static OpenAPI mirror drifts from the live spec" below |

## Branching — always start from up-to-date `main` (not lintable)

A past session created a new feature branch from the tip of another working branch instead of `main`, without checking that this branch had already been merged. The result was only correct by luck (the merge was a fast-forward). Rules:

- **Always create a branch from an up-to-date `origin/main`**: run `git fetch origin` and `git log origin/main --oneline -5` first, and check which PRs are open/merged before choosing the base.
- **Never stack a branch on another working branch** unless the user explicitly asks for it.
- **If the state is ambiguous** (pending PRs, user mentions merges, unclear base) — **ask the user** instead of assuming.
- If you branch from a stale base anyway: compare with `origin/main` immediately, and rebase onto `origin/main` before pushing.

## Secret scanning and example credentials (not lintable)

Documentation frequently needs to show what a credential looks like. Lessons from past sessions:

- Example credentials in docs (e.g. the AWS sample keys `AKIAIOSFODNN7EXAMPLE` / `wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY`) are **allowed** — they are the literal, publicly documented examples published by AWS. Secret scanners flag them anyway; dismiss those findings rather than altering the example.
- Prefer obviously-fake placeholders (`your-access-key-id`, `EXAMPLE-UUID`) in new documentation so most findings never appear.
- Never weaken the secret-scanning configuration of the repository to silence findings — fix the content instead.

## One commit per Pull Request — squash as you go (not lintable)

A branch carries exactly one commit. Fold each new change into the branch's existing commit instead of stacking a new one:

- **Subsequent changes**: `git add <files> && git commit --amend` — keep the message accurate (`--no-edit` only if the scope did not change); a multi-part change updates the message body too.
- **Already-pushed branch**: update it with `git push --force-with-lease` — never plain `--force`.
- **Branch with legacy stacked commits to clean up**: `git reset --soft origin/main && git add <files> && git commit` to rebuild a single commit, or `--fixup` + `GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash origin/main`.
- **Never** rewrite commits already merged to `main`, and never squash other people's commits.
- The final commit message must follow Conventional Commits and describe the whole branch change.

## Diff-based tests need git in their CI job (not lintable)

Diff-based linter tests (e.g. `page-deletion.test.js`) shell out to `git` to resolve the PR diff base. Lessons from a past session:

- **A CI job running git-dependent tests must provide git and the full history**: in GitHub Actions this is `actions/checkout` with `fetch-depth: 0` — without it, the diff base can sit beyond a shallow clone and the test fails loudly.
- **Diff-based tests must degrade gracefully**: resolve the diff base through a git call wrapped in try/catch — `ENOENT` (no git binary) → skip cleanly; an unresolvable configured ref (shallow clone, typo) → fail loudly. Never let a raw `execFileSync('git', …)` error escape a test (see `page-deletion.test.js` `diffBase()`).

## Guide commands must be executed as published before claiming validation (not lintable)

PR #42 (Secret Manager Vault synchronization guide, merged 2026-11-09) claimed in its description that every command was "validated end to end", yet a review reproduced two failures in the published commands as written:

1. **Environment variables silently ignored** — the guide defined the instance credentials in `BAO_ADDR`/`BAO_TOKEN` and stated that bare `vault` commands "send their requests to `$BAO_ADDR`". The official HashiCorp Vault CLI ignores `BAO_*` (those are the OpenBao CLI variables): with only `BAO_*` exported it falls back to its default address, and with `VAULT_ADDR` also exported it hits the *client* Vault. Every command "worked" in the validating session's shell while silently targeting the wrong server as published.
2. **File form fed with the API envelope** — `vault kv put … @file.json` stores the file verbatim as the secret data map, and the guide piped the raw `vault kv get -format=json` output (the full API response: `request_id`, `lease_id`, `data`, …) into it. The command exits 0; the failure only surfaces later at the guide's own SHA-256 digest check (`Field "key" not present in secret`).

The session had validated a *variant* of the commands (differently-configured shell, values passed inline), then re-dressed them for publication — renaming variables, switching to the file form — without re-running them. Both failures share the signature: the command succeeds while doing the wrong thing.

Rules:

- **Validate commands exactly as they will be published** — same variables, same file forms, same paths, same order. A validated variant is not validation of the published text.
- **Run the guide's own verification steps to the end** (digest comparisons, expected outputs such as `Seal Type`/`Version`) — "the command succeeded" is not end-to-end validation.
- **Silent-success behavior is the high-risk zone** — CLI env fallbacks, `@file` ingestion, `jq` filters: verify which server a command touched and what data it stored, not just its exit code.
- Reviewers: for guides, reproduce before approving — here it caught what the linter, CI and the author's session all missed.

## Dependency maintenance — findings pending action (not lintable)

The PR #32 dependency security sweep (merged 2026-10-27) cleared all 81 `yarn audit` advisories. Its local review surfaced six maintenance findings that were deliberately **not** fixed in that PR — dependency sweeps must stay minimal and reviewable, and each finding below needs its own scoped change. Logged here so they cannot be forgotten, in priority order:

1. **Unused direct `dompurify` dependency** — no first-party code imports it (`src/` never references it; only `package.json` and `yarn.lock` mention it). In Yarn 1, the `resolutions` entry alone forces the patched version onto transitive copies; the direct dependency only gives the lock entry a second reason to exist. **Action**: remove the direct dependency, keep the resolution.
2. **No guard against dependency rot** — advisories are published *after* dependencies are pinned, so a clean audit state starts decaying the moment it is reached. **Action**: add a recurring safety net — a scheduled (e.g. monthly, non-blocking) `yarn audit` CI job, or Dependabot grouped updates. Security posture is a process property, not a one-off state: a PR clears today's alerts, a scheduled audit catches tomorrow's.
3. **`resolutions` block accretion (43 entries, mixed styles)** — exact pins (`jiti: 1.21.0`, `tinypool: 2.2.0`, `katex: 0.18.4`) sit next to ranges, and global entries shadow scoped ones: the global `webpack-dev-middleware: ^7.4.6` makes the scoped `webpack-dev-server/webpack-dev-middleware: ^7.4.6` redundant. A global resolution forces *every* consumer of a package onto one range, silently overriding any tool that needs another major. **Action**: one-off cleanup PR — drop resolutions now covered upstream, prefer scoped entries (the `ws` trio — `webpack-dev-server/ws`, `webpack-bundle-analyzer/ws`, `sockjs/ws` — is the intended pattern).
4. **PR #32 description understates two resolved versions (nit)** — the lock resolved `follow-redirects` **1.16.2** (table says 1.16.1) and `serialize-javascript` **7.1.4** (table says 7.1.3); the table listed the resolution floors while `^` ranges resolved to newer patches at install time. Awareness only.
5. **Stale Node floor in AGENTS.md** — the Tech Stack section says Node >= 18.0, but `undici@7.30.1` declares `engines: node >=20.18.1`; the dependency set now effectively requires Node 20.18+. CI is safe (`.nvmrc` = 20 and all CI jobs use `node-version-file`), but a contributor on Node 18 hits engine warnings. **Action**: update the AGENTS.md line in a one-line PR.
6. **Pre-existing broken anchor in the build output** — `yarn build` warns that the FR object-storage quickstart (`/fr/docs/storage/object-storage/quickstart/`) links to `/fr/openapi/#tag/identity-access-management/PUT/iam/token/convert`, an anchor that does not exist. Reproduces on `main`; was out of scope for the dependency sweep. **Action**: separate documentation-fix PR or ticket.

None of these is lintable today; item 2 may graduate to an automated guard once the scheduled audit job exists.

## Never commit the worktree `node_modules` symlink (not lintable)

Two documentation PRs failed CI with `EEXIST: file already exists, mkdir /home/runner/work/docs/docs/node_modules` on `yarn install --frozen-lockfile`. Root cause: previewing the branches through git worktrees, each worktree had `node_modules` symlinked to the main checkout's directory — and a `git add -A` run while amending swept that symlink into the commit. On CI, `actions/checkout` recreated the symlink before yarn ran; `yarn install` then failed to create the directory. The `.gitignore` pattern (`node_modules/`, with a trailing slash) matches directories but **not symlinks**, which is why the guard never fired.

Rules:

- **Never run `git add -A` / `git commit -a` in a worktree with a linked `node_modules`** — stage explicit paths, or check `git status` for the symlink before committing.
- The `.gitignore` pattern is `node_modules` (no trailing slash) so it also matches a symlink — keep it that way.
- A branch that already contains the symlink: `git rm --cached node_modules`, then amend — and verify with `git ls-tree HEAD | grep 120000` (symlink mode), which must return nothing.

## Static OpenAPI mirror drifts from the live spec (not lintable)

A session comparing a Confluence IAM delivery note against the documentation concluded that several live Client Facing Gateway endpoints were undocumented — the analysis had been run against `static/files/openapi.yaml`, which turned out to be ~5 months stale (version `2026-06-10` vs `2026-11-23`, 179 vs 197 paths): missing the organisation `PATCH`, the iampolicy list variants, the subject-space assignment `POST` and the AK/SK endpoints. Every "missing endpoint" actually existed in production documentation.

Root cause: the `/openapi` page (`src/pages/openapi.js`) renders the **live** spec client-side on `docs.numspot.com` (`https://api.eu-west-2.numspot.com/openapi`), and only falls back to the committed mirror where the live spec is blocked by CORS (localhost, GitLab Pages previews). The mirror is a snapshot; the live spec is the source of truth (also linked from `docusaurus.config.ts`). The documented refresh command (`make spec-update`) did not exist — no Makefile in the repo.

Rules:

- **The mirror is a snapshot, not the source of truth** — for any endpoint-existence or documentation-gap analysis, read the live spec (`https://api.eu-west-2.numspot.com/openapi`, linked in `docusaurus.config.ts`), not the mirror.
- **Refresh the mirror when the API surface changes** (`make spec-update`, or `yarn spec:update`) — in particular before shipping documentation that asserts the presence or absence of API endpoints.
- The script refuses to overwrite the mirror on an invalid or empty live spec; treat a failure as an API-side incident, not a local nuisance.
