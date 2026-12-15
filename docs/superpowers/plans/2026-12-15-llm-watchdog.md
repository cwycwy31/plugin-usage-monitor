# LLM Watchdog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpower-executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an LLM-level watchdog that detects runaway model calls, notifies the user outside the Usage tab, and offers a default-off sticky auto-pause switch.

**Architecture:** A pure Host `LlmWatch` state machine observes `llm/stream`, maintains in-memory rolling windows, and persists aggregates/alerts/feed state into the existing state file. The Host wires it to DSH events and authenticated routes. A client poller feeds an always-loaded overlay and desktop notifications; the Usage tab gets a model-calls section.

**Tech Stack:** Node.js ESM, DSH Cordis plugin APIs (`llm/stream`, `agent/status`, `session/event`, `webServer`), browser Web Notification API, Web Locks/localStorage, per-tab sessionStorage, React via the existing client module.

**Spec:** `docs/superpowers/specs/2026-12-15-llm-watchdog-design.md`

## Global Constraints

- Never store or send prompt text, tool arguments, or response text; only counts, ids, reasons, timestamps, provider/model names, and purposes.
- Alerts are session-level; never claim a plugin identity.
- Auto-pause is off by default and sticky until manual Resume or switching it off.
- User-facing strings exist in both `zh` and `en`; all colors/typography use `--dsw-alias-*` and host fonts.
- All new HTTP routes use the existing exact-path, `auth: 'required'` registration pattern.
- Existing tool monitoring, tool auto-brakes, plugin toggles, and the usage tab must keep passing.
- A call blocked by auto-pause must not call `next()` or reach the provider.

## Review Focus

- Missing or partial `usage` must not make a burning call invisible; token rules use reported subtotal as a lower bound and mark partial usage.
- Failed, aborted, or error-finished calls still count as attempts and their reported usage still counts.
- A manual Resume must not instantly re-pause on calls from the old window.
- A lost/reset state must not make the client stop notifying forever; feed identity is detected.
- The overlay/poller must load without the Usage tab being open, and must be removed on plugin unload.

---

### Task 1: Config and state schema

**Files:**
- Modify: `lib/config.js`, `lib/state.js`
- Modify: `test/config.test.js`, `test/state.test.js`

**Interfaces:**
- Produces: `config.llmWatch` with `enabled`, `windowMs`, `loopCalls`, `idleCalls`, `tokenCalls`, `tokenBudget`, `stallMs`, `cooldownMs`.
- Produces: `state.llm = { feedId, nextAlertId, sessions, alerts, pauses, preferences: { autoPause } }`.
- Produces: `normalizeState` fills missing LLM fields; `pruneState` prunes old LLM alerts/sessions.

- [ ] Write failing config tests for defaults and for clamping bad `llmWatch` values.
- [ ] Write failing state tests for the initial LLM shape, normalization of malformed/missing LLM data, and pruning.
- [ ] Run `node --test --test-isolation=none test/config.test.js test/state.test.js`; expect the new tests to fail.
- [ ] Implement the config block and state helpers (including a random `feedId`, numeric alert ids, and `cooldownClearedAt` on sessions).
- [ ] Re-run the two test files; expect all tests to pass.
- [ ] Commit.

### Task 2: Pure LLM watchdog and stream wrapper

**Files:**
- Create: `lib/llm-watch.js`
- Create: `test/llm-watch.test.js`

**Interfaces:**
- `new LlmWatch({ config, state, now, newRequestId })`.
- `startRequest({ sessionId, provider, model, purpose }): string | null`.
- `observeChunk(requestId, chunk): void`.
- `endRequest(requestId, { error, aborted } = {}): void`.
- `tick(): boolean` (true when an alert was created).
- `setSessionRunning(sessionId, running)`, `recordProgress(sessionId)`, `forgetSession(sessionId)`.
- `isPaused(sessionId): boolean`, `resumeSession(sessionId): boolean`, `setAutoPause(enabled): boolean`.
- `overview({ sessionLabel, available, enabled }): object`, `feed({ after, feedId, sessionLabel }): object`.
- `wrapLlmStream(watch): async generator (options, next)`; blocks without calling `next` for a paused session.

- [ ] Write failing tests for attempt counting, cumulative usage, failed/aborted attempts, loop/idle/token/stall rules, cooldown, sticky pauses, resume clearing, feed baseline/reset, and overview labels.
- [ ] Write failing tests for the wrapper: pass-through yields the original chunks; paused call calls no provider; no-session pass-through.
- [ ] Run `node --test --test-isolation=none test/llm-watch.test.js`; expect failures.
- [ ] Implement the state machine and wrapper with the exact defaults from the spec.
- [ ] Re-run the tests; expect pass.
- [ ] Commit.

### Task 3: Authenticated LLM routes

**Files:**
- Modify: `lib/http.js`
- Modify: `test/http.test.js`

**Interfaces:**
- `createLlmFeedHandler(feed)`: GET `/__plugin-usage/llm/feed?after=<id>&feedId=<id>`.
- `createLlmSettingsHandler(setAutoPause)`: POST body `{ autoPause: boolean }`.
- `createLlmResumeHandler(resumeSession)`: POST body `{ sessionId: string }`.
- Feed response: `{ feedId, latestAlertId, alerts, truncated, newCount }`.

- [ ] Write failing handler tests for valid feed/after/reset, invalid query, settings validation, resume 200/404, method 405, and error body shape.
- [ ] Implement the three handlers using the existing JSON body limit and error helpers.
- [ ] Re-run `node --test --test-isolation=none test/http.test.js`; expect pass.
- [ ] Commit.

### Task 4: Host wiring into the monitor

**Files:**
- Modify: `index.js`

**Interfaces:**
- Consumes: `LlmWatch`, `wrapLlmStream`, the new handlers, and the existing `sessionLabel`, `queueSave`, `webServer`, and `state`.
- Produces: LLM data included in `/overview`; LLM feed/settings/resume routes.

- [ ] Wire an `LlmWatch` instance and include `llm: llmWatch.overview(...)` in `buildOverview`.
- [ ] Seed/track running agents from `agent/status`, durable progress from `session/event`, and call `forgetSession` on disposal.
- [ ] Register the `llm/stream` wrapper inside the optional `llm` service injection; queue saves after watched calls and alert-producing ticks.
- [ ] Register the three new authenticated routes and resume/setting persistence callbacks.
- [ ] Update cleanup/tick/prune logic so no timers/listeners leak.
- [ ] Run `node --check index.js` and the full existing suite; then commit once wired.

### Task 5: Client notification poller and overlay

**Files:**
- Modify: `client.js`

**Interfaces:**
- Client feed state: per-tab sessionStorage key holding `{ feedId, lastAlertId }`.
- Client poller: calls the feed route every ~5s, baselines on first run/reset, emits new alerts to the in-app store, and calls `new Notification` only when granted.
- `shell.overlay` occupant: compact, dismissible notices; no DOM writing outside the component.
- Web Locks/localStorage ledger: at most one desktop notification per alert.

- [ ] Add the poller in an `apply` effect with clean disposal and query-string handling.
- [ ] Add the feed/sessionStorage baseline logic and coalescing for truncated backlogs.
- [ ] Add the always-loaded overlay component and notice store; register it only if the slot is available.
- [ ] Add Web Locks/desktop-notification arbitration and permission guards.
- [ ] Verify `node --check client.js`, locale key tests, and test the notification API manually where possible.
- [ ] Commit.

### Task 6: Model calls UI and controls

**Files:**
- Modify: `client.js`

**Interfaces:**
- Usage tab reads `overview.data.llm`.
- Desktop notifications control calls `Notification.requestPermission()` and shows unsupported/denied/granted states.
- Auto-pause switch POSTs the settings route; resume POSTs the resume route.

- [ ] Add summary counters, alert rows, collapsible recent-session list, empty/unavailable states, permission control, and auto-pause switch.
- [ ] Add new localization keys in both dictionaries; keep all display tokens theme-based.
- [ ] Add request in-flight/error handling and refresh after settings/resume actions.
- [ ] Run `node --check client.js`, dictionary tests, and the full suite.
- [ ] Commit.

### Task 7: Documentation and live verification

**Files:**
- Modify: `README.md`, `docs/superpowers/specs/2026-12-15-llm-watchdog-design.md` (mark accepted/changes)

**Interfaces:**
- No new code interfaces.

- [ ] Document the LLM section, notification permission, config defaults, auto-pause behavior/limits, and feed baseline.
- [ ] Run `node --test --test-isolation=none`; expect all tests to pass.
- [ ] Reload the plugin in DSH; verify `/overview`, `/llm/feed`, `/llm/settings`, `/llm/resume` all require auth.
- [ ] After the next real model turn, inspect the state file to confirm a watched session/token aggregate appears.
- [ ] Verify the overlay and desktop notification in the real DSH client if a signed-in browser is available; otherwise report it as not visually verified.
- [ ] Commit and report.
