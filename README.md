# Plugin usage monitor

Shows which installed DSH plugin bundles are actually used, which look suspicious, and pauses a failing tool in one Session when it starts looping.

## Where it is

Install this bundle in the current profile, reload the page, then open **Plugins → Usage**. The tab shows:

- a summary of enabled/installed bundles, unused candidates, suspicious bundles, bundles whose usage cannot be judged, and paused tools;
- one card per profile-installed bundle with its status, recent use, calls, errors, error rate, latency, and attributed tools;
- tools that could not be attributed to a profile bundle;
- tools currently paused by the monitor, with a **Resume** control;
- recent loop, high-error-rate, and slow-call alerts.

The monitor only shows the profile it is running in. It does not read other profiles.

## What is authoritative, and what is inferred

- **Authoritative from DSH events:** tool call counts, errors, latency, last-used time, plugin row state and diagnostics, and tool exposure while the monitor is running.
- **Inferred:** which bundle owns a tool. DSH does not expose a tool's registering plugin, so the monitor scans profile-installed bundle sources for `register({ name: "..." })`-shaped code and intersects that with the tools currently registered in DSH. Source scanning is read-only and bounded. A name inferred for two bundles is treated as ambiguous and not attributed. Use `toolOwners` in config to correct or add ownership.
- **Not observable:** whether a plugin's UI was clicked, whether a skill or command was used, and background work outside the DSH tool pipeline. A bundle with no attributed tools is shown as **Cannot judge**, never as unused. Disabled bundles are shown as disabled, not unused.

Statistics start when the monitor is first enabled and persist across restarts and disable/enable cycles. Earlier Sessions are not backfilled. A call count of zero means "not called since monitoring began", not "never called in this installation".

## Auto-braking

Auto-braking is on by default and is scoped to one **Session + tool**:

- 3 consecutive errors for the same tool in the same Session, or
- 4 repeated calls with the same arguments and the same result.

It then denies that tool for that Session for 10 minutes. The denied call's message names the tool and says the user can resume it in **Plugins → Usage**. A success resets the error count; changed arguments or a changed result reset the repeat count. Calls denied by the monitor itself are not counted, and calls without a Session never brake. Frequency alone never brakes a tool; it only shows in the metrics.

Resume a braked tool from **Plugins → Usage → Paused tools**. The brake also expires automatically. Disabling the monitor removes all guards; unexpired brakes may return when the monitor is enabled again. Loop counters live in memory and reset on Host restart.

Auto-braking can only deny a DSH tool call. It cannot stop a plugin that works outside the tool pipeline or performs compression/other side effects before a request is sent. It does not change any plugin's configuration or disable a bundle.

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
- `retentionDays`: daily buckets and alerts older than this are pruned (1–365).
- `toolOwners`: optional tool-name → bundle-package-name map; overrides inferred ownership.

Invalid values fall back to defaults; numeric values are clamped to the ranges above.

## Data

Stats are stored locally at `$DSH_HOME/plugin-usage-monitor/<profile>.json` (`DSH_HOME` defaults to `~/.dsh`, profile to `default`). Nothing is uploaded. Raw tool arguments and results are never written; loop detection hashes them in memory only. Daily buckets are kept for `retentionDays`, totals and last-used times remain, and the newest 200 alerts are kept. A corrupt state file is replaced with a fresh one and the tab shows a warning.

## Limitations

- Attribution is best-effort; a plugin with no attributable tools cannot be judged unused.
- Only the current profile is monitored.
- There is no history before first enable.
- A tool call made without a Session counts in statistics but cannot trigger a per-Session brake.
- The monitor does not measure memory/CPU cost or count UI clicks.
- The tab needs the Host route `/__plugin-usage/overview`; if it is unreachable, the tab shows a retryable error instead of an empty list.
