<img src="icon.svg" width="64" height="64" alt="Plugin usage monitor icon" align="right">

# Plugin usage monitor for DeepSeek Harness

**See which DeepSeek Harness plugins are actually used, which are slow or failing, and where your model calls are going.**

[![Tests](https://github.com/cwycwy31/plugin-usage-monitor/actions/workflows/test.yml/badge.svg)](https://github.com/cwycwy31/plugin-usage-monitor/actions/workflows/test.yml)
[![npm](https://img.shields.io/npm/v/dsh-plugin-usage-monitor)](https://www.npmjs.com/package/dsh-plugin-usage-monitor)
[![Latest release](https://img.shields.io/github/v/release/cwycwy31/plugin-usage-monitor)](https://github.com/cwycwy31/plugin-usage-monitor/releases)
[![DeepSeek Harness plugin](https://img.shields.io/badge/DeepSeek-Harness%20plugin-4C7DF0)](https://github.com/cwycwy31/plugin-usage-monitor)

It tracks tool calls per installed bundle, flags unused, suspicious, or incompatible plugins, pauses failing tools when they loop, and watches DSH's model stream for no-progress loops, idle burns, token burn, and stalls. From the same page you can enable, disable, or uninstall plugins, inspect feature overlap, and copy a self-contained issue report for an AI.

![Plugin usage monitor summary](assets/usage-summary.png)

## Install

Requires DSH 0.3.0-rc.2 or newer.

From the DSH plugin market, open **Plugins → Plugin Market** (**插件 → 插件市场**), search for **Plugin usage monitor** (`dsh-plugin-usage-monitor`), and install it. Or install from the command line:

```bash
dsh plugin --profile <name> add dsh-plugin-usage-monitor
```

For local development, clone this repository and install the directory:

```bash
git clone https://github.com/cwycwy31/plugin-usage-monitor.git
```

In DSH, open **Plugins** and choose **Add plugin** to install the cloned `plugin-usage-monitor` directory. The plugin manager adds the profile dependency and loader patch; no global npm install is needed. If you downloaded a ZIP instead, extract it and select the extracted folder. Alternatively, install the GitHub source with `dsh plugin --profile <name> add github:cwycwy31/plugin-usage-monitor`.

Open **Plugins → Usage** (**Plugins → 使用情况** in Chinese). Enable the bundle first if it is not already enabled.

> DSH's pnpm supply-chain policy holds a newly published npm version for up to 24 hours. If the plugin market shows the new version as waiting, wait for the window to pass, or allow that exact version in the profile's `pnpm-workspace.yaml` under `minimumReleaseAgeExclude`.

## What you get

The **Usage** tab shows:

- a summary of enabled/installed bundles, unused candidates, suspicious bundles, bundles with no observable tools, bundles whose tool ownership could not be resolved, and paused tools;
- clickable summary cards: filter cards apply their filter and scroll to the plugin list, **Feature overlap** scrolls to its groups, **Enabled / installed** scrolls to the plugin list, and **Paused** scrolls to the paused-tools section;
- one card per profile-installed bundle with its status, recent use, calls, errors, error rate, latency, and attributed tools;
- a **What is wrong** block on flagged cards that names the exact cause: version requirement vs current DSH, the failed plugin row and its error, or the affected tool with its error rate / slow-call threshold;
- a **Copy issue for AI to fix** button on cards with an **What is wrong** block that copies the plugin name/version, status, issue details, diagnostics, tool health, and the suggested next step;
- an **Ignore** button on suspicious cards that removes the plugin's suspicious marker and drops it from the suspicious count; ignored cards stay under **All** with an **Unignore** button;
- a **Feature overlap** section that groups installed plugins whose names, descriptions, or tools suggest the same kind of capability; the summary shows the group count;
- **Expand** / **Collapse** controls for tool lists (lists over six tools start collapsed), and an **Enable** / **Disable** button plus an **Open plugin page** button on every card, plus a short next-step hint for unused, failed, incompatible, and suspicious bundles;
- a collapsible list of tools that could not be attributed to a profile bundle;
- tools currently paused by the monitor, with a **Resume** control;
- recent loop, high-error-rate, and slow-call alerts.
- a **Model calls** section with the rolling token/call window, model-call anomalies, per-session state, a desktop-notification control, and an **Auto-pause** switch.
- a **Plugin usage leaderboard** ranking up to 10 profile plugins by attributed tool-call count.

The monitor only shows the profile it is running in. It does not read other profiles.

## Managing plugins

The **Enable** / **Disable** button on a card calls DSH's plugin manager for that bundle; it is a real change, not a monitor-only toggle. The route is authorized like the overview, and the Host only accepts bundle names present in the current inventory. After a change the tab refreshes itself; a change that needs a DSH restart or a plugin-manager failure is reported in a banner at the top of the tab. The **Open plugin page** button switches to the Installed tab for the same bundle.

Removable profile bundles also have **Uninstall**. The button asks for inline confirmation, then calls DSH's `removeBundle` to remove the package from the profile and unload it. Historical usage statistics are kept. The monitor's own card does not offer self-uninstall (its page would disappear mid-request); uninstall it from DSH's plugin manager instead. Non-removable bundles and official installation bundles have no Uninstall button.

Cards with a **What is wrong** block also show **Copy issue for AI to fix**. The copied report is built from the same monitoring metadata: plugin name and version, enabled/status/verdict, the localized issue details, diagnostics, plugin rows, tool health counters, and the suggested next step. It does not read or copy prompt, response, or tool-argument/result text, and copying does not disable the plugin or change configuration. A failed copy is reported in the tab banner.

Suspicious cards also have **Ignore**. Ignoring removes the plugin's suspicious badge and **What is wrong** block, excludes it from the **Suspicious** filter and summary count, and persists the plugin name in state. The card stays in **All** with an **Ignored** badge and **Unignore** action. Ignoring does not disable the plugin, does not change its tool statistics, and does not turn off tool brakes, tool alerts, or model-call monitoring.

## Feature overlap detection

The **Feature overlap** section groups installed profile plugins whose names, descriptions, or tools match the same capability. Current categories are remote access, multi-agent teams, desktop automation, vision, image generation, and plugin marketplaces. A group appears only when at least two installed plugins match; the summary stat counts groups. Clicking the summary stat scrolls to the group list; clicking a plugin name in a group switches to **All** and scrolls to that plugin's card. The match is a keyword/category heuristic based on plugin metadata and tools, not a guarantee: similar-looking plugins can be missed and adjacent plugins can be grouped. Nothing is disabled automatically; use the plugin cards to confirm.

## Plugin usage leaderboard

The **Plugin usage leaderboard** ranks up to 10 profile-installed plugins by total attributed tool-call count. Counts are cumulative over retained statistics, include tool calls only (not UI activity or LLM requests), and hide plugins with zero calls. Tool ownership comes from the same source-scan inference as the plugin cards, so calls that cannot be attributed are excluded. The section sits below Model calls and above the plugin filters.

Plugin cards show a short Chinese description. Known profile bundles use curated Chinese summaries; other English-only descriptions are translated automatically through DSH's translator service (anonymous Bing, then Google) and cached for the current Host process. If translation is unavailable or fails, the original English description is shown. Only the plugin description text is sent to the translator; usage statistics and session content are never sent. Package names and titles are left as-is. This affects the Usage cards only; DSH's own plugin list still uses each plugin's own metadata.

## Model-call watchdog

The watchdog observes DSH's `llm/stream` boundary, so it sees streaming model requests (including calls made inside a plugin that stay on DSH's model path), not just tool calls. For each session it keeps a rolling window, default 5 minutes, and creates a session-level alert when:

- at least 5 non-failed, non-aborted model attempts happen without a task-progress event between them. Failed and aborted attempts (for example DSH's automatic retries after a transport error) do not count toward this rule. Task progress means a user message, a tool call, or a tool result (goal/task progress counts too); step and request bookkeeping, assistant attempt/message outcomes, retries, and compaction events do not count;
- at least 3 attempts happen while that session has no running agent;
- at least 8 attempts in the window have at least 300000 effective tokens (input + output; cacheRead excluded);
- an open model request has received no new chunk for 120 seconds.

Alerts are session-level. DSH does not put a plugin or bundle identity on a model call, so the monitor does not claim that a particular plugin caused an alert. `sessionStorage` keeps the model-call cursor per browser tab; `localStorage` plus Web Locks deduplicates desktop notifications across windows. A state reset gets a new feed id and the client re-baselines.

The **Model calls** section shows the rolling window, recent alerts, paused sessions, a token usage leaderboard, and recent sessions. New alerts appear in an in-app `shell.overlay` notice and, after you allow desktop notifications in that section, as system notifications. The in-app notice and the poller load at app start, so the Usage tab does not have to be open. The first poll after enabling establishes a baseline; existing alerts are not replayed. Poller errors back off from 5 seconds to 60 seconds and reset after a successful poll.

**Auto-pause** is off by default. When switched on, any new model-call alert pauses further model requests for that session. The pause is sticky: it lasts until you press **Resume** or switch Auto-pause off. Other sessions continue. Manual Resume clears that session's rolling windows and cooldown, so it cannot immediately re-pause. Paused calls fail by throwing a coded error from the model stream, outside DSH's request-error retry path, so even a retry policy that retries every failure cannot turn the pause into an endless loop. Calls made outside DSH's model runtime are not affected.

Each alert row shows its cause, an inferred origin, a suggested fix, and a **一键复制问题交给ai去解决** button (**Copy issue for AI to fix**). The button copies a self-contained issue report to the clipboard — alert metadata, cause, origin, thresholds, candidate plugins, and the suggested investigation — so it can be pasted to an AI. It does not pause the session or change config. The origin line uses request `purpose` labels when present and an inferred **session agent loop** marker for deeply frozen, unlabelled requests; older alerts may show **unmarked**.

When model alerts exist, the section also shows **Candidate source plugins (inferred)**: enabled profile plugins whose source appears to call a model API (`llm.stream`, `llm.prepareCall`, or `ctx.llm`), excluding this monitor. This is a source scan, not runtime attribution, and is not proof that a candidate made the alert's calls. Each candidate has **Open plugin page** and **Disable** actions; Disable asks for inline confirmation before performing a real plugin change.

The candidate scan is bounded like the tool scan and skips comments and test files, so very large or minified packages can be skipped; an empty candidate list does not prove no plugin is involved.

The **Token usage leaderboard** ranks up to 10 sessions by provider-reported cumulative token total, with each session's call count. It is session-level, not plugin-level; totals may include cached prompt tokens, and sessions disappear from the ranking when their aggregates are pruned by `retentionDays`.

Token-burn uses **effective tokens** (`inputTokens + outputTokens`); `cacheRead` is excluded. The window total and leaderboard still show the provider-reported total including cached reads, and alert rows show both effective and total counts. Alerts generated under the old cache-inclusive rule are revalidated on load: a `token_burn` reason that no longer meets the effective-token threshold is removed, and an alert left with no reasons is dropped.

## What is authoritative, and what is inferred

- **Authoritative from DSH events:** tool call counts, errors, latency, last-used time, plugin row state and diagnostics, and tool exposure while the monitor is running. A tool that was used and later unregistered keeps its recorded calls in the card or in the unattributed list, marked as retired.
- **Inferred:** which bundle owns a tool. DSH does not expose a tool's registering plugin, so the monitor scans each bundle package and its row-module packages for `tools.register(...)`, `defineTool({ name: "..." })`, tool-definition objects whose `name` sits near an `execute`, and local tool-name variables passed into `tools.register`. It intersects those names with tools currently registered in DSH plus tool names already present in the recorded statistics. Comments and test directories/files are skipped. Source scanning is read-only and bounded. A name inferred for two bundles is treated as ambiguous and not attributed. Tools created from a runtime manifest or another shape the scan does not recognize can still be missed; use `toolOwners` in config to correct or add ownership. A removed tool can still lose its owner if its source no longer contains the name and no override exists; its calls remain visible as unattributed.
- **Inferred for model calls:** candidate source plugins and the inferred agent-loop origin. DSH does not expose the caller's plugin identity at `llm/stream`; candidate plugins are enabled profile bundles whose source matches model API usage, and the alert's origin uses a request purpose when present or a deep-frozen request marker otherwise. These are not confirmed callers.
- **Not observable:** whether a plugin's UI was clicked, whether a skill or command was used, and background work outside DSH's tool and model pipelines. A bundle with no tool registration signals and no attributed tools is shown as **No observable tools**; an enabled bundle with tool signs that did not match a current tool is shown as **Ownership unresolved**. Neither is shown as unused. Disabled bundles are shown as disabled, not unused.

The card's **Combined last-20 error rate** (各工具近 20 次合计错误率) sums each attributed tool's own latest 20 calls; it is not the bundle's true last 20 calls across all tools. Suspicious-bundle flags use each tool's own last 20 calls.

Statistics start when the monitor is first enabled and persist across restarts and disable/enable cycles. Earlier Sessions are not backfilled. A call count of zero means "not called since monitoring began", not "never called in this installation".

## Auto-braking

Auto-braking is on by default and is scoped to one **Session + tool**:

- 3 consecutive errors for the same tool in the same Session, or
- 4 repeated calls with the same arguments and the same result.

It then denies that tool for that Session for 10 minutes. The denied call's message names the tool and says the user can resume it in **Plugins → Usage**. A success resets the error count; changed arguments or a changed result reset the repeat count. Calls denied by the monitor itself are not counted, and calls without a Session never brake. Frequency alone never brakes a tool; it only shows in the metrics.

Resume a braked tool from **Plugins → Usage → Paused tools**. The brake also expires automatically. Disabling the monitor removes all guards; unexpired brakes may return when the monitor is enabled again. Loop counters live in memory and reset on Host restart.

Auto-braking can only deny a DSH tool call. It cannot stop a plugin that works outside the tool pipeline or performs compression/other side effects before a request is sent. Auto-braking itself never changes plugin configuration or disables a bundle; only the separate **Disable** button does.

## Configuration

Put a `config` mapping on the `plugin-usage-monitor` row in the profile's `cordis.patch.yml` (there is no settings form in this version):

```yaml
- id: plugin-usage-monitor
  config:
    autoBrake:
      enabled: true
      consecutiveErrors: 3
      identicalRepeats: 4
      cooldownMs: 600000
    alerts:
      minCalls: 5
      errorRatePercent: 30
      slowMs: 10000
    llmWatch:
      enabled: true
      windowMs: 300000
      loopCalls: 5
      idleCalls: 3
      tokenCalls: 8
      tokenBudget: 300000
      stallMs: 120000
      cooldownMs: 600000
    retentionDays: 30
    toolOwners:
      my_tool: my-plugin-bundle
```

- `autoBrake.enabled`: set to `false` to keep alerts but never pause a tool.
- `autoBrake.consecutiveErrors`: consecutive failed calls needed (1–100).
- `autoBrake.identicalRepeats`: identical calls needed (1–100).
- `autoBrake.cooldownMs`: pause duration (1000–86400000 ms).
- `alerts.minCalls` / `alerts.errorRatePercent`: recent-call sample and high-error threshold (last 20 calls per tool).
- `alerts.slowMs`: a call slower than this flags the tool as slow.
- `llmWatch.enabled`: set to `false` to turn off the model-call watchdog and its section.
- `llmWatch.windowMs`: rolling window for model-call attempts, default 300000 ms (10000–3600000).
- `llmWatch.loopCalls`: non-failed, non-aborted attempts in the window required for a no-progress alert (1–1000).
- `llmWatch.idleCalls`: attempts in the window required for an idle-burn alert (1–1000).
- `llmWatch.tokenCalls` / `llmWatch.tokenBudget`: attempts and effective tokens required for a token-burn alert (cacheRead excluded).
- `llmWatch.stallMs`: an open model call that has produced no chunk for this long is stalled, default 120000 ms (1000–3600000).
- `llmWatch.cooldownMs`: minimum time between alerts for one session, default 600000 ms.
- `retentionDays`: daily buckets and alerts older than this are pruned (1–365).
- `toolOwners`: optional tool-name → bundle-package-name map; overrides inferred ownership.

Invalid values fall back to defaults; numeric values are clamped to the ranges above.

## Data

Stats are stored locally at `$DSH_HOME/plugin-usage-monitor/<profile>.json`. The profile name comes from `DSH_PROFILE`; if that is absent the monitor uses the `DSH_PROFILE_DIR` folder name, then falls back to `default`. `DSH_HOME` defaults to `~/.dsh`. If a Host process provides neither profile variable, profiles sharing that Host and home would share `default.json`. Usage statistics are never uploaded. To translate an English-only plugin card description, the monitor sends that description text to DSH's anonymous translator (Bing, then Google) and caches the result in memory; usage data and session content are not sent. Raw tool arguments and results are never written; loop detection hashes them in memory only. Model-call data contains session ids, provider/model names, purposes, counts, token totals, reasons, and timestamps, never prompt or response text. LLM alerts, session aggregates, the Auto-pause preference, and active LLM pauses persist across Host restarts; rolling windows are per-process and the client feed cursor lives in the tab's `sessionStorage`. Daily buckets are kept for `retentionDays`, totals and last-used times remain, and the newest 200 tool and LLM alerts are kept. A corrupt state file is replaced with a fresh one and the tab shows a warning.

## Limitations

- Attribution is best-effort. UI/theme/skill plugins with no tool calls are labeled **No observable tools**; tool-owning bundles the scan could not match are labeled **Ownership unresolved**. Neither can be judged unused automatically.
- Only the current profile is monitored.
- There is no history before first enable.
- A tool call made without a Session counts in statistics but cannot trigger a per-Session brake.
- The monitor does not measure memory/CPU cost or count UI clicks.
- The tab needs the Host route `/__plugin-usage/overview`; if it is unreachable, the tab shows a retryable error instead of an empty list.
- Tool history is kept only through recorded statistics and source scanning; there is no durable per-tool ownership table independent of the bundle source.
- Model-call alerts cannot precisely identify a plugin package; candidate plugins are source-scan inferences, and a model request a plugin sends directly outside DSH's model runtime is invisible to the watchdog and cannot be paused.
- The plugin usage leaderboard counts attributed tool calls only; it excludes model-call counts (not attributable to a plugin), UI/theme activity, and unattributed tool calls, and hides plugins with zero calls.
- The token leaderboard ranks sessions, not plugins, and its totals include provider-reported tokens (which may include cached prompt tokens) from retained session aggregates.
- Token rules depend on provider-reported usage. When some calls omit usage, the effective-token rule is evaluated over the reported subtotal as a lower bound and the alert marks the data partial.
- Provider-reported total tokens include cache reads, which can dominate a long-context session (for example, over 99% of the provider total). `token_burn` now uses effective tokens, so that cached context alone does not trigger it; the default `tokenBudget` is 300000 effective tokens. Totals shown in the window metric and leaderboard still include cache reads.
- Stalled detection measures time since the last stream chunk, not total call duration. The monitor keeps the last-chunk timestamp for each open call in memory but does not persist a full chunk timeline, so slow generation that emits no chunks cannot be distinguished from network silence.
- Auto-pause can block new calls through DSH but cannot cancel a model request already in flight. It is an opt-in heuristic, not a guarantee against every token source.
- A thrown pause failure reaches every consumer of that model stream, not only the agent loop; other DSH stream consumers must propagate it like a provider failure.
- Repeated failed model requests do not trigger the no-progress rule, so DSH's automatic transport retries are not reported as a plugin loop; they still appear in the failed counts of an alert that fires for another reason.
- The copied issue report contains only monitor metadata (session ids/titles, counts, tokens, reasons, purposes, thresholds, and candidate names), never prompt or response text. Copying does not pause calls, cancel an in-flight request, or change plugin config; candidate inference and plugin actions can be wrong, so verify before disabling anything.
- An active LLM pause on a session left inactive for `retentionDays` is pruned along with that session. Resume before expiry if that matters.
- Desktop notifications require permission and a running DSH client; the in-app notice is shown only while the app is open.

## Feedback

Bug reports and feature requests are welcome in [GitHub Issues](https://github.com/cwycwy31/plugin-usage-monitor/issues). If this plugin saves you time, a star helps others find it.
