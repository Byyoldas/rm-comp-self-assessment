# RM Comp Self-Assessment Tool

A role-adapted, evidence-based self-assessment tool for research managers and research-management
professionals, built against the **European Competence Framework for Research Managers (RM Comp)**
(European Commission, Research and Innovation, 2025 — `RM_Comp_Assesment.pdf`).

The tool asks what you actually do, not how you'd rate yourself. It infers a defensible
Foundational/Intermediate/Advanced/Expert level per competency from concrete evidence, compares it
to what your role requires, and produces a specific, descriptor-grounded development plan.

Available in **English and Turkish**, chosen via the toggle on the welcome screen (locked once an
assessment starts, so a session never mixes languages).

## Running it

Two processes, no database, nothing to provision.

```bash
cd server && npm install && npm run dev   # http://localhost:4000
cd client && npm install && npm run dev   # http://localhost:5173
```

Open `http://localhost:5173`. That's the whole app.

Everything runs offline; no API key is needed.

**Tests & framework validation:**
```bash
cd server && npm test        # vitest: engine unit tests + automated fidelity check
cd server && npm run fidelity  # standalone framework coverage report (also at GET /api/fidelity)
```

## Running a shared assessment for a team

If several colleagues need to take the assessment and have their results land in one place, run
**one** copy of the app yourself and have everyone use that — don't have each person run their own
copy, since each copy only knows about its own local sessions.

1. **Enable the admin dashboard.** Copy `server/.env.example` to `server/.env` and set
   `ADMIN_TOKEN` to any long random string. Keep this value private — it's the password to see
   everyone's results.
2. **Set a shared password.** In the same `server/.env`, set `SHARE_PASSWORD`. Colleagues sign in
   with username `team` and this password.
3. **Run `./share.sh`.** It builds the app, serves it on port 4000 and opens an
   [ngrok](https://ngrok.com) tunnel (free account needed). It refuses to start without a password.
   Your machine has to stay on and online; press Ctrl+C to stop sharing.
4. **Send colleagues the URL.** Each person enters their name on the welcome screen (this is what
   identifies their submission to you later), works through the assessment, and can close the tab
   at any point — their session id is remembered in their own browser's `localStorage`, so they can
   come back to the same URL later and resume automatically.
5. **View results at `/<your-url>/admin`.** Enter your `ADMIN_TOKEN` once (it's remembered in your
   browser) to see a table of every submission on the server — name, role, completion status, how
   many competencies got a defensible level, and high-priority gap count — updating live as people
   finish. From there you can export everyone's results together as one CSV or JSON, or open/export
   any individual person's full report.

This needs no database and no hosting account. The trade-off is that it only works while your
machine (or wherever you're running the server) is on and the tunnel is active — if you need a
permanent link people can return to independently of your laptop, you'd deploy `server/` and
`client/` to a small persistent host instead (e.g. Render/Railway), which is a separate step not
covered here.

Colleagues can also leave comments about the tool itself (button in the page footer); they appear
at the bottom of the admin page and are stored in `server/data/feedback.jsonl`.

**Privacy note:** competency self-assessment is sensitive, appraisal-adjacent information. The
`/admin` route is the only place that aggregates multiple people's results, and it's useless
without the token — never share `ADMIN_TOKEN` with anyone who shouldn't see the whole team's
results. Individual `/api/sessions/:id/*` links are not admin-gated (a session id is that person's
own private key to their own results, the same way the rest of the app works), so don't post a
completed session's direct link somewhere public.

## What was built

| Deliverable | Where |
|---|---|
| Structured RM Comp dataset (50 competencies, 7 domains, verbatim descriptors) | `shared/framework.json` |
| Role-profile relevance layer (application-layer, not RM Comp) | `shared/roleProfiles.json` |
| One question per competency | `server/src/engine/questionBank.ts` |
| Evidence evaluator (written example + ticked behaviours) | `server/src/engine/evidenceEvaluator.ts` |
| Assessment engine | `server/src/engine/adaptiveEngine.ts` |
| Scoring / gap-analysis / report engine | `server/src/engine/scoringEngine.ts` |
| Evidence upload (CV/JD/etc.) | `server/src/lib/documentExtract.ts`, `engine/documentaryEvidence.ts` |
| Session persistence (pause/resume) | `server/src/store/sessionStore.ts` |
| REST API | `server/src/routes/*.ts` |
| Framework fidelity validator | `server/src/lib/fidelityCheck.ts` |
| Test suite | `server/src/**/__tests__/*.test.ts` |
| Full 8-step UI (mode → role → evidence → questions → dashboard → gaps → report) | `client/src/pages/*.tsx` |
| Dashboard (heatmap, current-vs-target, priority board) | `client/src/components/*.tsx` |
| Report (view + PDF print + JSON/CSV export) | `client/src/pages/Report.tsx` |
| Turkish translation (framework + role profiles) | `shared/framework.tr.json`, `shared/roleProfiles.tr.json` |
| Bilingual question/report text + Turkish-aware evidence heuristics | `server/src/i18n/*.ts` |
| Language toggle + full client i18n dictionary | `client/src/i18n/strings.ts`, `components/Layout.tsx` |
| Admin dashboard — token-gated multi-participant collection | `server/src/routes/admin.ts`, `client/src/pages/Admin.tsx` |

## Architecture

```
rm-comp-assessment/
  shared/            # framework.json, roleProfiles.json, types.ts — used by both sides
  server/            # Express + TypeScript. Owns ALL scoring logic — the client never scores itself.
    src/
      lib/           # framework loader, document text extraction, fidelity checker
      engine/        # questions, evidence evaluation, assessment engine, scoring
      routes/        # REST endpoints
      store/         # JSON-file session persistence (server/data/sessions/<id>.json)
  client/            # React + Vite + TypeScript + Tailwind. Rendering only.
```

**No database.** Framework data is static JSON; assessment sessions are one JSON file per
session under `server/data/sessions/`, keyed by a UUID the browser keeps in `localStorage`. That's
what makes "pause and continue" work with zero infrastructure. If this needs to scale to many
concurrent users later, swapping the file store for a real DB behind `sessionStore.ts`'s
`load/save` interface is a contained change.

**Scoring lives entirely server-side.** The client never computes a level, confidence, or gap —
it only renders what `/api/sessions/:id/report` returns. This is deliberate: it's what makes the
"don't reveal scoring in a gameable way" requirement possible while still being fully transparent
about the *result* (every conclusion traces back through evidence → descriptor text).

## How the RM Comp framework is represented

`shared/framework.json` is a direct, verbatim transcription of the 29-page source PDF: 7 domains,
50 competencies, each with up to 4 levels (Foundational/Intermediate/Advanced/Expert) and their
descriptor bullets exactly as written. One competency (*Managing the Grant/Research Support
Office*) has no Foundational descriptors in the source PDF — that gap is preserved and explicitly
flagged (`_note` field, and the fidelity checker treats it as a known/expected gap rather than
silently filling it in or silently failing).

`shared/roleProfiles.json` is a **separate, clearly-labelled application layer** — 12 role
profiles (Research Support, Grant/Proposal Management, Post-Award Management, etc.) used only to
decide which competencies are asked about and to suggest (never impose) a starting target
level. Every place this appears in the UI says explicitly that it isn't part of RM Comp.

## Internationalization (English / Turkish)

**Design principle: internal identifiers stay canonical English everywhere; only display text is
localized.** `Level` values (`"Foundational"`, `"Advanced"`, …), competency/domain ids, and dimension
enums are never translated — all comparison, sorting, and scoring logic in
`adaptiveEngine.ts` / `scoringEngine.ts` is completely language-agnostic. Only the *text shown to
the user* is swapped, via a display-only `levelLabel(level, lang)` helper on both sides.

- `shared/framework.tr.json` / `shared/roleProfiles.tr.json` — Turkish translation overlays, keyed
  by the same competency/profile ids as the English source. `server/src/lib/framework.ts`'s
  `localizeFramework(lang)` merges English structure with Turkish text, **falling back to English
  per-level if a translation is missing or has a mismatched bullet count** rather than silently
  showing nothing — and the fidelity checker (`translationParity` in its report) treats any such
  fallback as a failure, so a translation gap can't ship unnoticed.
- The question wording (`i18n/questionText.ts`), evidence heuristics
  (`i18n/textAnalysis.ts` — Turkish-aware tokenization, stopwords, and outcome-verb/vague-language
  detection using stem matching since Turkish is agglutinative), and all report/gap-analysis prose
  (`i18n/reportText.ts`) are fully bilingual, generated per-session from `session.lang`.
- A session's language is fixed at creation (`POST /api/sessions` takes `{ lang }`) and never
  changes — the toggle in the header is disabled once a session exists, so a session can't end up
  with mixed-language questions and answers.

## How the assessment works

1. **Which competencies** (`roleEngine.ts`):
   - *Quick:* 7, one per domain — the most relevant one for the selected role profiles.
   - *Standard:* every competency of high or medium relevance (24–45 with one profile).
   - *Full:* all 50.
   - *Targeted:* the ones the user picks.

2. **One question per competency** (`questionBank.ts`): a request for one real example, quoting the
   competency description, with the behaviours of every level listed underneath as tick boxes.

3. **Scoring** (`evidenceEvaluator.ts`): RM Comp levels are treated as a ladder. A level counts when
   the example has at least 25 own words (framework sentences pasted in don't count) **and** at least
   half of the behaviours are ticked at that level and at every level below it. Wording is not matched
   against the framework, and the tool cannot verify that an example is true or relevant, so results
   are partly self-declared; the text and ticks are stored for review.

4. **Conservative award rule**: a level needs direct evidence with signal ≥ 0.35 (weaker evidence
   is credited at the entry level only). Low-specificity answers are gated independently of the
   evaluator (`gateBySpecificity` in `adaptiveEngine.ts`), so a future evaluator can't bypass it.

## Current vs. target competence

Every competency tracks two independent things: the evidence-supported **current level**, and a
**target level** — which is *never* auto-set to "Expert" or inferred purely from years of
experience or job title. The target comes from what the user says their current role requires
and/or their described future role, with a role-profile-based suggestion offered as a starting
point the user can freely override. Users choose whether to assess against their current role,
a future role, or both (`RoleProfile.tsx`).

## Development plan and training needs (after the CARDEA toolkit)

Inspired by the CARDEA project's toolkit (self-assessment, training needs analysis, development plan):

- **Timeline per gap.** On the Gap Analysis page each gap has a selector: short term (6 months),
  medium term (1 year), long term, or "not planned for now". Stored as `session.planTimeline`
  (`POST /api/sessions/:id/plan-timeline`) and carried on `DevelopmentGap.timeline`.
- **Development plan (Word).** `GET /api/sessions/:id/development-plan.docx` (`server/src/lib/planDocx.ts`,
  wording in `server/src/i18n/planText.ts`, English or Turkish to match the assessment). Gaps are ordered by the
  chosen timeline; gaps put off to "later" are listed separately. Fields for projects, evaluation and manager
  sign-off are left blank to complete by hand.
- **CARDEA Academy modules.** `shared/academyModules.json` maps RM Comp competencies to the Academy's free modules.
  The module list was read from a screenshot of cardeahub.eu/cardea-academy, and the competency-to-module mapping is
  this tool's own proposal, not CARDEA's: review it. Modules are suggested only where the gap starts at Foundational or
  below, because the Academy teaches foundational skills.
- **Organisation training needs (admin).** `GET /api/admin/training-needs?token=…` and a section on `/admin`:
  across completed assessments, each competency's share of people below target (urgency) and average relevance to
  their target role (importance), placed in CARDEA's urgency x importance matrix (`server/src/engine/orgNeeds.ts`).
  Anonymous: no names or session ids. Missing evidence is reported but not counted as a gap.

## Evidence handling

- **Written examples with ticked behaviours** — the primary evidence source, scored as above.
- **Documentary** (uploaded CV/JD/etc.) — extracted via `pdf-parse` / `mammoth`, then matched
  against descriptor vocabulary in `documentaryEvidence.ts`. Deliberately capped low (max signal
  0.3): on its own it can credit the entry level at most.
- Documents are processed locally by this app's own server.

## Known limitations

- Results are partly self-declared: the tool checks that an example is long enough and own-worded,
  not that it is true, relevant to the competency, or different from other answers.
- Each competency rests on a single example. In Quick mode a domain level rests on one competency.
- Document extraction supports `.txt`, `.md`, `.pdf`, `.docx`. No OCR for scanned/image-only PDFs.
- Session storage is flat JSON files — fine for individual/small-team local use, not designed for
  concurrent multi-tenant production load.
- The Turkish translation is a full professional translation of all 50 competencies and every UI
  string, but — like any single-pass human/AI translation — hasn't been reviewed by a second
  native-speaker linguist; structural completeness (every competency, every level, matching bullet
  counts) is enforced by the fidelity checker, but nuance/register wasn't independently audited.
- Role-profile relevance weighting (`roleProfiles.json`) is a reasonable first-pass design, built
  for this tool, not validated against real RM Comp usage data.
- The admin dashboard (`/admin`) uses a single shared token, not per-user accounts — fine for one
  team lead collecting a small group's results, not designed for larger or multi-team deployments
  where you'd want individual admin logins and audit trails. It's English-only (an internal tool,
  not part of the bilingual participant-facing flow).

## Framework fidelity

`server/src/lib/fidelityCheck.ts` (also `GET /api/fidelity`, also run automatically in
`npm test`) checks: all 50 competencies and 7 domains are present; every level's descriptors match
the source verbatim; every question (in **both** English and Turkish) quotes the competency's own
description; any gap in level coverage (like the one
documented gap above) is an expected, labelled one rather than a silent omission; and the Turkish
translation overlay has full structural parity with English (same competencies present, same
levels populated, same bullet count per level) — a mismatch here is exactly the kind of thing that
would otherwise silently fall back to English, so it's treated as a hard failure, not a warning.
