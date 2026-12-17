# LLM watchdog and notifications

Date: 2026-12-15
Status: Approved (2026-12-15)
Scope: `@local/plugin-usage-monitor`

## Why

The current monitor records tool dispatches (`tools/execute`, `tools/result`) and tool-level
auto-brakes. A context-compression plugin works at the model boundary and can keep making model
calls without producing tool calls. If it loops, the current tab can still say "unused" or look
quiet while tokens are spent, and it never alerts the user unless they are looking at the tab.

The user reported exactly this for a context-compression plugin and asked for two things:

1. LLM-level monitoring with notifications when token consumption looks stuck.
2. A way to stop the burn automatically.

The selected direction is: do (1) now, and keep (2) available as an optional, off-by-default switch.
The user also accepted that calls cannot be reliably attributed to a plugin package and that this
design is session-level.

## Goals

- Observe every streaming model call that passes through DSH's `llm/stream` boundary, including
  calls made by a plugin's own hooks rather than by a tool.
- Keep per-session call and token statistics for a rolling window, plus totals since monitoring
  started, without persisting prompt or response content.
- Detect suspicious consumption patterns and create one deduplicated alert per session per
  cooldown.
- Notify the user even when the Usage tab is not open, using an always-on client poller and a
  frame-wide `shell.overlay` notice; when browser permission allows it, also send a desktop
  notification through the Web Notification API.
- Offer a visible **Auto-pause** switch. It is off by default. When enabled, an LLM alert pauses
  further model calls for that session for a cooldown, while other sessions continue.
- Keep the existing tool monitoring, tool auto-brakes, and usage tab working unchanged.

## Non-goals

- **Naming the plugin that made a model call.** DSH's `llm/stream` options carry a session ID and
  an optional purpose, but no plugin or bundle identity. Alerts describe the session and the
  observed pattern; they must not claim "billion-context did this".
- **Stopping a plugin.** Auto-pause blocks model calls for one session. It does not disable or
  uninstall a bundle.
- **Manual pause from this release.** Only the automatic pause required by the optional switch is
  included. A manual "pause this session now" action can be added later.
- **Seeing calls that bypass DSH's `llm` service.** A provider request made directly over the
  network is invisible and cannot be blocked here.
- **External messaging** (WeChat, email, push), a background daemon, or notifications while the
  DSH application is not running.
- **Cost in currency.** Tokens are shown both as effective (input + output) and as the
  provider-reported total including cache reads; no price conversion.
- **Automatic plugin attribution through logs or version-specific source names.**

## What DSH exposes (verified in this installation)

- The Host event `llm/stream` is a waterfall bound to the `llm` runtime:
  `'llm/stream'(this: LlmRuntime, options: GenerateOptions, next: () => AsyncIterable<StreamChunk>)`.
  It wraps every streaming model call, including calls made by plugins. The listener must call
  `next()` unless it is deliberately short-circuiting.
- `GenerateOptions` includes `sessionId?: SessionId`, `purpose?: string`, `provider`, `model`,
  `messages`, `system`, `tools`, and `signal`. LOOP-built requests are deep-frozen; observers must
  not mutate them.
- `StreamChunk` includes `usage` chunks with `TokenUsage` (`inputTokens`, `outputTokens`,
  optional `totalTokens`, cache/reasoning fields), and a `finish` chunk with a reason. Some
  adapters may omit usage; a missing usage must be treated as unknown, not zero.
- `billion-context` (the compression plugin under discussion) itself hooks `llm/stream` and calls
  `next()`. Its normal DSH model calls therefore pass through this boundary. Requests it sends
  outside DSH's model runtime are not visible.
- Events `agent/status` (live running/idle changes) and `session/event` (durable session events)
  are available for the idle and progress signals.
- There is no Host or Client notification/toast service in the current installation. The client
  has a global `shell.overlay` slot, and this bundle already declares `dsh.client.immediately:
  true`, so its client module loads when the app starts.
- The Web Notification API still needs browser permission. There is no reason to assume DSH's
  desktop shell has granted it. This design must handle granted, denied, prompt, and unsupported
  states; the in-app overlay must not depend on that permission.

## Approaches considered

- **A. LLM watchdog + notifications only** (selected first): universal, works for any plugin that
  uses the DSH model runtime, never blocks work. It cannot identify the calling plugin and can
  miss calls outside DSH.
- **B. A + automatic stop** (selected as an optional switch): same observation layer, plus a
  session-level guard that refuses further model calls when a threshold is crossed. Stronger
  protection, but it can interrupt legitimate long work, so it must be off by default and
  resumable.
- **C. Billion-context-specific monitoring** (not selected): inspect that plugin's own hooks,
  logs, or admin route. More specific, but version-dependent and unable to protect against other
  plugins.

Chosen: ship A, and ship B's guard behind an off-by-default switch in this same release. The
switch is a real, working control, not only a config placeholder.

## Design

### 1. Host model watcher

Add an optional Host service injection for `llm`; the monitor must still load and run when that
service is absent. Register one `llm/stream` listener that observes and passes through:

- On entry, record start time, `sessionId`, `purpose`, provider, model, and a request-local
  identity. Do not mutate `options`.
- Wrap the iterator returned by `next()` so each chunk is yielded unchanged. Read `usage` chunks
  and the `finish` reason on the way through, then record the completed request.
- Propagate aborts and errors unchanged. An attempted call counts in the rolling window from the
  moment it starts; usage reported before an error or abort still counts toward token totals.
  Completion is not required for call-based rules, and no call outcome counts as durable progress.
  Known failed or aborted attempts do not count toward the no-progress threshold.
- Track open requests for the stall rule. A request is stalled when it has produced no chunk for
  `llmWatch.stallMs`; the last-chunk timestamp is kept in memory per request and chunk activity
  resets the timer. A timer is cleared on finish, abort, or plugin unload.
- Never store prompt text, tool arguments, response text, or raw usage payloads. In-memory request
  fingerprints (if used for repeated-call diagnostics) must not be written to disk.

New module boundary: a pure LLM watchdog/state machine (tested with a fake clock and synthetic
chunks) separated from the Cordis wiring. The wiring owns the `llm/stream` subscription and the
agent/session listeners:

- seed live agents at start, then maintain running/idle state from `agent/status`;
- record a durable-progress timestamp from `session/event` per session only for task-progress
  events (`user/message`, `tool/call`, `tool/result`, and goal/task progress when present), ignoring
  step/request bookkeeping, assistant attempt/message outcomes, retries, compaction events, and
  live streaming frames;
- a session without a live running agent counts as idle.

Calls without a `sessionId` are ignored for per-session rules and cannot be paused. They must not
be grouped under a made-up session.

### 2. Detection rules

All rules are per session. One alert may list several matched reasons. An attempted call enters
the rolling window when it starts; reported usage from any attempt, including usage received
before an error or abort, contributes to token totals. Rules are evaluated when a call starts,
when it ends, and when a stall timer fires. An open call whose last chunk (or start, when no chunk
has arrived yet) is `stallMs` old is the stalled case.

Default thresholds live under a new `llmWatch` config block (editable in the profile patch):

| Rule | Fires when (within `windowMs`) | Default |
| --- | --- | --- |
| No-progress loop | at least `loopCalls` non-failed, non-aborted attempted calls and no durable task-progress event between the first call and now | 5 calls, 300000 ms |
| Idle burn | at least `idleCalls` calls while the session has no running agent | 3 calls, 300000 ms |
| Token burn | at least `tokenCalls` attempted calls and at least `tokenBudget` effective tokens (input + output; cacheRead excluded) | 8 calls, 300000 effective tokens, 300000 ms |
| Stalled call | an open call has produced no chunk for `stallMs` | 120000 ms |

- The token-burn rule uses effective tokens (`inputTokens + outputTokens`), excluding cache reads.
  `usage.totalTokens` is retained as the provider-reported cache-inclusive total for display and
  the leaderboard. A missing usage value is not zero: token-burn is evaluated over the reported
  subtotal as a lower bound, and the alert/session carries `usageKnownCalls` and `partialUsage`.
  With no reported usage at all, the call-based rules still work. Alert rows record both
  `freshTokens` and `totalTokens`.
- While a session is auto-paused no new alerts are generated for it; its existing alert remains
  visible. After a manual Resume, that session's rolling windows and cooldown are cleared so it
  cannot re-pause immediately.
- Cooldown is `cooldownMs` (default 600000 ms) per session. Further matches during cooldown update
  the recorded windows but do not create another alert. After cooldown, a still-matching session
  can create a new alert.
- Threshold values are first-pass defaults and may be tuned after observing real usage. They are
  clamped like the existing config; invalid values fall back to defaults.

These are heuristics. A legitimate long task can look like a burn; the alert-only default means
the user sees it without the monitor interfering with work.

### 3. Alerts and persistence

An LLM alert records at least:

- an incrementing `id`, `createdAt`, `sessionId`, matching `reasons`, attempted/completed/
  failed-or-aborted call counts, token totals with whether usage is partial, provider/model list,
  `windowMs`, and the relevant thresholds;
- for a stall, time since the last chunk and whether the call is still open;
- no prompt, response, or messages content.

Alerts are appended to the existing monitor state atomically with the existing persistence path,
pruned by `retentionDays`, and capped (the existing newest-alert handling is the model). Session
aggregate totals (calls, input/output tokens, last call time) are also kept. Rolling windows and
open-request timers are in memory; after a Host restart the windows start empty, while persisted
alerts, aggregates, preferences, and active auto-pauses remain.

The existing `state` repair logic must add the new fields cleanly and report a state warning
rather than losing unrelated tool statistics.
The state also carries a random `feedId` used to detect state resets in the notification feed.

### 4. Notification delivery

All notification paths are driven by one client-side poller started from the client plugin's
`apply` (it must not depend on the Usage tab being mounted):

- Poll a lightweight authenticated route for alerts newer than the last seen id, with a short
  browser interval (about 5 seconds) and backoff on errors. Stop it on plugin unload.
- The feed carries a random `feedId` that changes whenever Host state is recreated, plus the
  latest alert id. Browser storage holds `{ feedId, lastAlertId }`. With no stored value, or a
  different `feedId` (state reset), the client baselines the current latest id and sends no
  historical notifications. With the same `feedId`, a reconnect delivers alerts created since
  `lastAlertId` (bounded per poll; a large backlog is coalesced into one summary). This catches
  alerts missed during a transient disconnect without replaying on every page load.
- Each window polls for its own in-app notices. Desktop notifications are de-duplicated across
  windows with a shared browser-storage ledger guarded by the Web Locks API (best-effort fallback
  when unavailable), so at most one desktop notification is emitted per alert per browser origin.
- For each new alert, add an in-app notice to a small shared client store. The `shell.overlay`
  occupant renders a compact, dismissible notice (a small stack cap, theme-token styling, pointer
  events enabled only on the notice itself). It does not cover the app when no alert exists.
- If `Notification` is available and permission is `granted`, also call `new Notification` with the
  alert summary. The Usage tab has a "Desktop notifications" control that calls
  `Notification.requestPermission()` from a click, plus a "Test notification" action. It shows
  unsupported/denied/granted states. If permission is denied or the API is absent, the in-app
  notice still works and the UI explains the limitation.
- Notification text is localized and summarizes facts, not a guessed cause, for example:
  "Session 24ecf7e6... / 12 calls, 480,000 tokens in 5 minutes / no new session progress".

The poller is active while the DSH client application is running. If the app is closed, no
desktop notification is produced; this is a stated limitation, not a background Windows service.

### 5. Optional auto-pause switch

The model section contains an off-by-default **Auto-pause** switch. Its preference is persisted in
the monitor state on the Host through an authenticated route, so every browser window sees the
same setting.

When it is on:

- any new LLM alert for a session (all four rule types) first records the alert, then creates a
  session pause. The pause is sticky: it lasts until the user presses **Resume** or switches
  Auto-pause off; it does not expire on its own. A session with no running agent can still be
  paused;
- while the session is paused, the LLM listener refuses further model calls for that session by
  short-circuiting before `next()`. The call surfaces as a clearly coded, non-retryable model
  failure; it must not reach the provider. The exact stream/error shape is validated against the
  running DSH runtime before implementation is accepted;
- other sessions are untouched; calls without a session ID cannot be paused; blocked calls are
  not counted as model attempts;
- while paused, that session generates no new alerts. **Resume** ends the pause and clears that
  session's rolling windows, cooldown, idle/no-progress state, and discards outcome tracking for
  calls already in flight, so it cannot immediately re-pause;
- switching Auto-pause off clears active automatic pauses (alerts and statistics remain).

Limits: an in-flight stream may finish after the pause is created; this blocks new calls, not an
already running request. Calls made outside DSH's `llm` runtime cannot be blocked. This is an
opt-in guard, not a guarantee that every possible token source is stopped.

### 6. Usage tab and overlay UI

Add a **Model calls** section to the existing Usage tab, above the plugin cards, with:

- compact summary counters for calls, tokens in the active window, active sessions, and
  anomalies;
- a settings row with the Desktop notifications control and the Auto-pause switch (with a short
  plain-language description of what it does);
- a recent alerts list/rows showing time, short session id, reasons, calls, tokens, and, when
  applicable, pause state and Resume;
- a collapsible recent-sessions list with calls, token totals, and running/paused state;
- empty and unavailable states (no model calls yet, LLM runtime missing, notification API
  unsupported/denied).

Visual direction: borrow Linear's dense, understated row rhythm and hairline borders, and Sentry's
clear incident hierarchy for alert rows. Use only DSH theme tokens for colors and fonts; no new
color palette, gradients, or shadows. A dedicated in-app notice uses the same tokens and stays
small and dismissible.

The existing tool summary, filters, plugin cards, and alert list stay in place.

### 7. Configuration, state, and routes

- Add `llmWatch` to config defaults and normalization: `enabled` (default true), `windowMs`,
  `loopCalls`, `idleCalls`, `tokenCalls`, `tokenBudget`, `stallMs`, `cooldownMs`. The Auto-pause
  on/off preference is state, not config; it is the visible switch. The pause is sticky in this
  release; no automatic pause duration is configured.
- Persist under state: LLM session aggregates, LLM alerts, active LLM pauses, preferences, a
  monotonic alert id, and a random `feedId` for reset detection. Keep the existing
  retention/pruning mechanisms.
- Extend the overview response with the LLM section for the tab.
- Add authenticated routes:
  - a lightweight feed for the poller (`after=<alertId>`) returning new alerts and the latest id;
  - a settings route for the Auto-pause preference;
  - a resume route for a paused LLM session.
  These follow the existing exact-path, `auth: 'required'` route pattern and validate their
  inputs; malformed requests do not change state.
- The client plugin's start-up is already declared in the manifest; no DSH manifest permission
  changes are needed. The overlay registration and the poller must be disposed with the plugin.

### 8. Privacy and security

- Store only counts, timestamps, session ids, model/provider names, purposes, and alert reasons.
  No message text, tool arguments, or response text in state, logs, or client notifications.
- All state-changing routes are authenticated like the existing overview/toggle/resume routes.
  Auto-pause cannot be turned on by an unauthenticated request.
- Do not attempt to identify a plugin by reading other plugins' private state or by claiming a
  plugin identity from a stack trace. If a future version adds attribution, it needs its own
  design.

## Failure modes and limits

- Session-level heuristics can be wrong; thresholds must remain configurable and alerts are
  advisory unless the user turns on auto-pause.
- Direct provider traffic outside DSH is invisible and unblockable.
- Browser notifications require user permission and a running DSH client; overlay notices work
  only inside the app.
- Token usage depends on the provider; some calls may have no usage data.
- An auto-pause may not cancel an in-flight stream and is not a plugin disable.
- The plugin must be reloaded when code changes; user-facing verification of the overlay,
  permission prompt, and desktop notification is required in the actual DSH Desktop.
- The current `llm/stream` handler can be nested with other plugins' handlers, including
  billion-context's. The watcher must not rely on being first or last, and must pass the original
  options and stream through. The auto-pause guard likewise must not depend on waterfall order for
  calls that reach this layer.

## Validation plan

1. Unit tests with a fake clock/stream: usage aggregation, attempts that end in error/abort,
   missing usage lower bounds, every detection rule, cooldown, alert shape, no raw content
   persisted, sticky pause/manual resume/window reset, switch-off cleanup, state repair/pruning,
   and config clamping.
2. Route tests: authenticated access, malformed bodies, invalid session ids, settings/resume
   transitions, feed baselining/backlog/feedId changes, and no stack traces in error bodies.
3. Live integration in DSH Desktop: generate real model calls and verify call/token counts; use a
   deliberately low threshold on a test profile to verify alert creation and the overlay; with the
   tab closed, verify the in-app notice and (after granting permission) the desktop notification;
   toggle Auto-pause on and verify further calls for the session do not reach the provider, then
   resume.
4. Compression-plugin acceptance: with billion-context active, trigger/observe a compaction and
   confirm its model calls appear in the watchdog; if its traffic bypasses `llm/stream`, stop and
   report the gap instead of claiming coverage. This is the primary scenario from the user.
5. Reload/disable/unload and Host restart: listeners and timers are removed, state survives
   according to the stated persistence rules, and the approval flow does not damage existing tool
   statistics.

## Decisions left to the builder

- The exact non-retryable failure/stream shape used when a paused session calls the model; validate
  it against DSH 0.3.0-rc.2 and ensure it cannot trigger provider calls or an uncontrolled retry
  loop.
- The precise subset of `session/event` kinds that proves durable progress; use the smallest safe
  set and ignore live streaming frames.
- Alert storage counts, session-pruning caps, and any small helper modules, within the stated
  retention and privacy constraints.

## Implementation resolutions (2026-12-15)

- The no-progress whitelist is `user/message`, `tool/call`, `tool/result`, plus `goal/*` and
  `task/*` prefixes. A still-matching session can alert again after cooldown; a stalled alert
  records `thresholds` and a `stall` snapshot (`openCalls`, `longestMs`, `thresholdMs`) and is not
  limited by a permanent per-call flag.
- Live agent runtime objects expose `status`; the Host seeds running state from it, reads
  `agent/created` status, and clears running on `agent/disposed`.
- Trigger logic stays in `lib/llm-watch.js`. The wrapper records a consumer stopping after a finish
  chunk as completed, and a thrown `AbortError` as aborted.
- A paused session's call throws a coded `LlmError` (falling back to a coded `Error`) from the
  `llm/stream` listener before calling `next()`. DSH's agent loop classifies a thrown stream error
  outside its `agent/request-error` waterfall, so the retry plugin — including `always` mode — does
  not see it. Other stream consumers must propagate this failure like a provider failure.
- The overview sums the rolling window across all sessions before limiting the displayed list to
  20. The client poller backs off 5s→60s on errors and resets after success. Feed cursors are
  per-tab `sessionStorage`; desktop notification dedupe uses `localStorage` plus Web Locks.
- Post-implementation correction (live evidence): the original token_burn rule used the
  cache-inclusive `usage.totalTokens`, so long-context sessions with ~99% cacheRead tripped the
  default 300000 budget. It now uses effective tokens (`inputTokens + outputTokens`) and the
  default budget stays 300000 effective tokens. Window and leaderboard displays remain
  provider-total/cache-inclusive and are labelled as such. Historical token_burn alerts without a
  `tokenBasis` are revalidated on load; reasons failing the effective-token threshold are removed
  and alerts with no reasons left are dropped.
- Alert rows render a cause line, an inferred origin line, a fix line, and a
  `一键复制问题交给ai去解决` (copy issue for AI) action. Copy is client-side clipboard work: the
  report carries alert metadata, cause, origin, thresholds, candidate plugins, and suggested
  investigation, and does not pause calls or change config. The origin line uses request `purpose`
  when present, otherwise a deep-frozen unlabelled request is marked as an inferred session
  agent-loop call. Candidate source plugins are enabled profile bundles whose source matches model
  API usage; they are explicitly inferred rather than runtime attribution. The section offers
  **Open plugin page** and **Disable** (inline confirmation) for candidates, and no manual pause
  route.
- The overview includes a token leaderboard: up to 10 sessions ranked by cumulative
  `totalTokens` (descending), excluding zero-token sessions, with session labels, attempt counts,
  and runtime/paused state. It ranks sessions rather than plugins and is derived from retained
  session aggregates; totals may include cached provider tokens.
