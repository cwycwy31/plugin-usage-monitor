window.__ModuleLoader__.load({
  id: '@local/plugin-usage-monitor',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useState } = React
    const NS = 'pluginUsage'

    const DICT = {
      zh: {
        tab: '使用情况',
        title: '插件使用情况',
        refresh: '刷新',
        loading: '正在读取使用情况…',
        loadError: '读取使用情况失败',
        retry: '重试',
        resumeFailed: '恢复失败',
        since: '统计始于',
        updated: '最近更新',
        emptyPlugins: '当前 profile 没有找到已安装的插件包。',
        summaryEnabled: '已启用 / 已安装',
        summaryUnused: '未使用候选',
        summarySuspicious: '疑似异常',
        summaryUnknown: '无法判断',
        summaryBrakes: '刹车中',
        filterAll: '全部',
        filterUnused: '未使用候选',
        filterSuspicious: '疑似异常',
        filterUnknown: '无法判断',
        emptyFilter: '这个筛选下没有插件。',
        statusEnabled: '已启用',
        statusDisabled: '已停用',
        statusFailed: '加载失败',
        statusUnknown: '状态未知',
        verdictUsed: '使用中',
        verdictUnused: '未使用候选',
        verdictUnknown: '无法判断',
        suspicious: '疑似异常',
        lastUsed: '最近使用',
        never: '监测以来未使用',
        calls: '调用',
        errors: '错误',
        recentErrorRate: '近 20 次错误率',
        avgLatency: '平均耗时',
        maxLatency: '最慢',
        rows: '插件行',
        phaseActive: '运行中',
        phaseFailed: '失败',
        phasePending: '等待',
        phaseLoading: '加载中',
        phaseUnloading: '卸载中',
        phaseDisabled: '已停用',
        phaseUnknown: '无活动',
        tools: '工具',
        noTools: '没有可归属的工具，无法判断是否被使用。',
        unattributedTitle: '未归属工具',
        unattributedHint: '这些工具无法可靠归到当前 profile 的插件包；它们的调用量仍然被完整记录。',
        noUnattributed: '没有未归属的当前工具。',
        brakesTitle: '正在暂停的工具',
        noBrakes: '当前没有正在暂停的工具。',
        resume: '恢复',
        resuming: '恢复中…',
        remaining: '剩余',
        reasonConsecutiveErrors: '连续失败',
        reasonIdenticalRepeats: '参数和结果相同的重复调用',
        session: '会话',
        alertsTitle: '最近告警',
        noAlerts: '还没有告警。',
        alertLoop: '循环调用',
        alertErrorRate: '错误率偏高',
        alertSlow: '调用过慢',
        notesTitle: '怎么看这些数字',
        noteHistory: '统计从监视器首次启用时开始，不回填之前的会话。',
        noteAttribution: '工具归属通过扫描插件包源码推测，可在配置里覆盖；界面类、技能类或没有可归属工具的插件显示“无法判断”，不等于没用。',
        noteBrake: '自动刹车只暂停当前会话里的那个工具，拦不住插件在 DSH 工具管线之外或请求发出前自己做的事。',
      },
      en: {
        tab: 'Usage',
        title: 'Plugin usage',
        refresh: 'Refresh',
        loading: 'Reading usage data…',
        loadError: 'Could not read usage data',
        retry: 'Retry',
        resumeFailed: 'Could not resume the tool',
        since: 'Recording since',
        updated: 'Updated',
        emptyPlugins: 'No installed plugin bundles were found for this profile.',
        summaryEnabled: 'Enabled / installed',
        summaryUnused: 'Unused candidates',
        summarySuspicious: 'Suspicious',
        summaryUnknown: 'Cannot judge',
        summaryBrakes: 'Paused',
        filterAll: 'All',
        filterUnused: 'Unused candidates',
        filterSuspicious: 'Suspicious',
        filterUnknown: 'Cannot judge',
        emptyFilter: 'No plugins match this filter.',
        statusEnabled: 'Enabled',
        statusDisabled: 'Disabled',
        statusFailed: 'Load failed',
        statusUnknown: 'Status unknown',
        verdictUsed: 'In use',
        verdictUnused: 'Unused candidate',
        verdictUnknown: 'Cannot judge',
        suspicious: 'Suspicious',
        lastUsed: 'Last used',
        never: 'Not used since monitoring began',
        calls: 'Calls',
        errors: 'Errors',
        recentErrorRate: 'Last-20 error rate',
        avgLatency: 'Avg latency',
        maxLatency: 'Slowest',
        rows: 'Plugin rows',
        phaseActive: 'Active',
        phaseFailed: 'Failed',
        phasePending: 'Pending',
        phaseLoading: 'Loading',
        phaseUnloading: 'Unloading',
        phaseDisabled: 'Disabled',
        phaseUnknown: 'Idle',
        tools: 'Tools',
        noTools: 'No attributable tools, so usage cannot be judged.',
        unattributedTitle: 'Unattributed tools',
        unattributedHint: 'These tools cannot be reliably assigned to a profile bundle; their calls are still recorded.',
        noUnattributed: 'No current tools are unattributed.',
        brakesTitle: 'Paused tools',
        noBrakes: 'No tools are paused right now.',
        resume: 'Resume',
        resuming: 'Resuming…',
        remaining: 'Remaining',
        reasonConsecutiveErrors: 'consecutive errors',
        reasonIdenticalRepeats: 'identical repeated calls with the same arguments and result',
        session: 'Session',
        alertsTitle: 'Recent alerts',
        noAlerts: 'No alerts yet.',
        alertLoop: 'Call loop',
        alertErrorRate: 'High error rate',
        alertSlow: 'Slow call',
        notesTitle: 'How to read these numbers',
        noteHistory: 'Statistics start when the monitor is first enabled; earlier Sessions are not backfilled.',
        noteAttribution: 'Tool ownership is inferred from bundle sources and can be overridden in config. UI-only, skill-only, or plug-ins without attributable tools show "Cannot judge", not unused.',
        noteBrake: 'Auto-braking pauses only that tool in the current Session. It cannot stop work a plugin does outside the DSH tool pipeline or before a request is sent.',
      },
    }

    const CSS = `
.pum-root { display:flex; flex-direction:column; gap:16px; padding:4px 0 36px; color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.5; }
.pum-toolbar { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.pum-heading { display:flex; flex-direction:column; gap:3px; min-width:0; }
.pum-title { margin:0; font-size:16px; font-weight:600; }
.pum-sub { color:var(--dsw-alias-label-secondary); font-size:12px; }
.pum-btn { border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); border-radius:8px; padding:5px 12px; font:inherit; font-size:12px; line-height:1.4; cursor:pointer; white-space:nowrap; }
.pum-btn:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); }
.pum-btn:disabled { opacity:.55; cursor:default; }
.pum-btn:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.pum-banner { border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-2); border-radius:10px; padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.pum-banner-error { border-color:var(--dsw-alias-state-error-primary); color:var(--dsw-alias-state-error-primary); }
.pum-banner-warn { border-color:var(--dsw-alias-state-warn-primary); color:var(--dsw-alias-state-warn-primary); }
.pum-summary { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:10px; }
.pum-stat { background:var(--dsw-alias-bg-layer-1); border:1px solid var(--dsw-alias-border-l1); border-radius:10px; padding:10px 12px; min-width:0; }
.pum-stat-value { font-size:20px; font-weight:600; line-height:1.25; font-variant-numeric:tabular-nums; }
.pum-stat-label { color:var(--dsw-alias-label-secondary); font-size:12px; margin-top:2px; }
.pum-stat-warn .pum-stat-value { color:var(--dsw-alias-state-warn-primary); }
.pum-stat-error .pum-stat-value { color:var(--dsw-alias-state-error-primary); }
.pum-filters { display:flex; gap:8px; flex-wrap:wrap; }
.pum-filter { border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-secondary); border-radius:999px; padding:4px 12px; font:inherit; font-size:12px; cursor:pointer; }
.pum-filter:hover { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); }
.pum-filter[aria-pressed="true"] { border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-brand-primary); background:var(--dsw-alias-bg-layer-2); }
.pum-filter:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.pum-card { background:var(--dsw-alias-bg-layer-1); border:1px solid var(--dsw-alias-border-l1); border-radius:12px; padding:14px; display:flex; flex-direction:column; gap:10px; min-width:0; }
.pum-card-head { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; }
.pum-card-title-wrap { min-width:0; flex:1 1 220px; }
.pum-card-title { margin:0; font-size:14px; font-weight:600; overflow-wrap:anywhere; }
.pum-pkg { color:var(--dsw-alias-label-secondary); font-size:12px; overflow-wrap:anywhere; }
.pum-badges { display:flex; gap:6px; flex-wrap:wrap; align-items:center; }
.pum-badge { display:inline-flex; align-items:center; border:1px solid var(--dsw-alias-border-l2); border-radius:999px; padding:1px 8px; font-size:11px; line-height:1.5; color:var(--dsw-alias-label-secondary); background:var(--dsw-alias-bg-base); white-space:nowrap; }
.pum-badge-success { color:var(--dsw-alias-state-success-primary); border-color:currentColor; }
.pum-badge-error { color:var(--dsw-alias-state-error-primary); border-color:currentColor; }
.pum-badge-warn { color:var(--dsw-alias-state-warn-primary); border-color:currentColor; }
.pum-badge-accent { color:var(--dsw-alias-brand-primary); border-color:currentColor; }
.pum-badge-muted { color:var(--dsw-alias-label-caption); }
.pum-desc { margin:0; color:var(--dsw-alias-label-secondary); font-size:12px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.pum-metrics { display:flex; flex-wrap:wrap; gap:6px 16px; font-size:12px; color:var(--dsw-alias-label-secondary); }
.pum-metric { display:inline-flex; gap:5px; align-items:baseline; max-width:100%; }
.pum-metric-value { color:var(--dsw-alias-label-primary); font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
.pum-metric-bad .pum-metric-value { color:var(--dsw-alias-state-error-primary); }
.pum-tools-block { display:flex; flex-direction:column; gap:6px; }
.pum-tools { display:flex; flex-wrap:wrap; gap:6px; }
.pum-tool { display:inline-flex; align-items:center; gap:6px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; padding:3px 8px; font-size:11px; line-height:1.5; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-secondary); max-width:100%; overflow-wrap:anywhere; }
.pum-tool-name { color:var(--dsw-alias-label-primary); font-weight:500; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; }
.pum-tool-high { border-color:var(--dsw-alias-state-error-primary); color:var(--dsw-alias-state-error-primary); }
.pum-tool-low { border-color:var(--dsw-alias-state-warn-primary); color:var(--dsw-alias-state-warn-primary); }
.pum-muted { color:var(--dsw-alias-label-secondary); font-size:12px; }
.pum-diagnostics { display:flex; flex-direction:column; gap:4px; color:var(--dsw-alias-state-error-primary); font-size:12px; overflow-wrap:anywhere; }
.pum-rows { border-top:1px solid var(--dsw-alias-border-l1); padding-top:8px; }
.pum-rows summary { cursor:pointer; color:var(--dsw-alias-label-secondary); font-size:12px; }
.pum-rows ul { list-style:none; margin:6px 0 0; padding:0; display:flex; flex-direction:column; gap:4px; }
.pum-row { display:flex; flex-wrap:wrap; gap:4px 8px; font-size:11px; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.pum-row-name { color:var(--dsw-alias-label-primary); font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; }
.pum-section { display:flex; flex-direction:column; gap:8px; }
.pum-section-head { display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; }
.pum-section-title { margin:0; font-size:13px; font-weight:600; }
.pum-section-hint { color:var(--dsw-alias-label-secondary); font-size:12px; }
.pum-tool-scroll { max-height:220px; overflow:auto; padding:2px; }
.pum-brake-list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:8px; }
.pum-brake { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; border:1px solid var(--dsw-alias-border-l2); border-radius:10px; padding:10px 12px; background:var(--dsw-alias-bg-layer-2); }
.pum-brake-main { display:flex; flex-direction:column; gap:3px; min-width:0; flex:1 1 220px; }
.pum-brake-title { display:flex; gap:8px; flex-wrap:wrap; align-items:baseline; color:var(--dsw-alias-label-primary); font-size:12px; }
.pum-brake-tool { font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-weight:600; }
.pum-brake-meta { color:var(--dsw-alias-label-secondary); font-size:11px; overflow-wrap:anywhere; }
.pum-alert-list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:6px; }
.pum-alert { display:flex; flex-wrap:wrap; gap:4px 10px; align-items:baseline; font-size:12px; color:var(--dsw-alias-label-secondary); border-bottom:1px solid var(--dsw-alias-border-l1); padding-bottom:6px; }
.pum-alert:last-child { border-bottom:none; padding-bottom:0; }
.pum-alert-time { color:var(--dsw-alias-label-caption); font-size:11px; white-space:nowrap; }
.pum-alert-kind { color:var(--dsw-alias-state-warn-primary); }
.pum-alert-tool { color:var(--dsw-alias-label-primary); font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; overflow-wrap:anywhere; }
.pum-notes { border:1px dashed var(--dsw-alias-border-l2); border-radius:10px; padding:10px 12px; color:var(--dsw-alias-label-secondary); font-size:12px; }
.pum-notes-title { margin:0 0 4px; color:var(--dsw-alias-label-primary); font-weight:600; }
.pum-notes ul { margin:0; padding-left:18px; display:flex; flex-direction:column; gap:3px; }
.pum-empty { border:1px dashed var(--dsw-alias-border-l2); border-radius:10px; padding:18px 14px; text-align:center; color:var(--dsw-alias-label-secondary); font-size:12px; }
.pum-error-card { border:1px solid var(--dsw-alias-state-error-primary); border-radius:10px; padding:12px; display:flex; flex-direction:column; gap:10px; color:var(--dsw-alias-state-error-primary); background:var(--dsw-alias-bg-layer-2); overflow-wrap:anywhere; }
.pum-loading { color:var(--dsw-alias-label-secondary); font-size:12px; padding:12px 0; }
@media (max-width:560px){ .pum-summary { grid-template-columns:repeat(2,minmax(0,1fr)); } .pum-card { padding:12px; } }
`

    function localeSnapshot(ctx) {
      return typeof ctx.locale.getSnapshot === 'function' ? ctx.locale.getSnapshot() : ctx.locale.getLocale()
    }

    function useLocaleRevision(ctx) {
      const [revision, setRevision] = useState(() => localeSnapshot(ctx).revision ?? 0)
      useEffect(() => {
        if (typeof ctx.locale.subscribe !== 'function') return undefined
        return ctx.locale.subscribe(() => setRevision(localeSnapshot(ctx).revision ?? 0))
      }, [ctx])
      return revision
    }

    function formatTime(ms, locale) {
      if (!Number.isFinite(ms) || ms <= 0) return '—'
      try {
        return new Intl.DateTimeFormat(locale || undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms))
      } catch {
        return new Date(ms).toLocaleString()
      }
    }

    function formatDuration(ms) {
      if (!Number.isFinite(ms) || ms < 0) return '—'
      if (ms >= 60000) return `${(ms / 60000).toFixed(1)} min`
      if (ms >= 1000) return `${(ms / 1000).toFixed(1)} s`
      return `${Math.round(ms)} ms`
    }

    function useOverview(ctx, attempt) {
      const [overview, setOverview] = useState({ status: 'loading', data: null, error: null })
      useEffect(() => {
        let active = true
        let controller = null
        let timer = null
        const overviewUrl = new URL('__plugin-usage/overview', document.baseURI).toString()
        async function load() {
          if (document.visibilityState === 'hidden') return
          if (controller !== null) controller.abort()
          controller = new AbortController()
          try {
            const response = await fetch(overviewUrl, {
              signal: controller.signal,
              credentials: 'same-origin',
              headers: { accept: 'application/json' },
            })
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const data = await response.json()
            if (active) setOverview({ status: 'ready', data, error: null })
          } catch (error) {
            if (!active || error?.name === 'AbortError') return
            setOverview(previous => ({
              ...previous,
              status: 'error',
              error: error?.message || String(error),
            }))
          }
        }
        void load()
        timer = setInterval(() => { void load() }, 3000)
        const onVisibility = () => {
          if (document.visibilityState === 'visible') void load()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          active = false
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisibility)
          if (controller !== null) controller.abort()
        }
      }, [attempt])
      return overview
    }

    function phaseLabel(row, t) {
      if (row.enabled === false) return t('phaseDisabled')
      switch (row.fiberPhase) {
        case 'active': return t('phaseActive')
        case 'failed': return t('phaseFailed')
        case 'pending': return t('phasePending')
        case 'loading': return t('phaseLoading')
        case 'unloading': return t('phaseUnloading')
        default: return t('phaseUnknown')
      }
    }

    function statusTone(status) {
      if (status === 'enabled') return 'success'
      if (status === 'failed') return 'error'
      if (status === 'disabled') return 'muted'
      return 'warn'
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh: DICT.zh, en: DICT.en }), 'plugin-usage-monitor: locale')
      const boundT = ctx.locale.bind(NS)

      function badge(label, tone) {
        return h('span', { className: `pum-badge pum-badge-${tone}` }, label)
      }

      function metric(label, value, bad) {
        return h('span', { className: bad ? 'pum-metric pum-metric-bad' : 'pum-metric' },
          h('span', null, label),
          h('span', { className: 'pum-metric-value' }, value),
        )
      }

      function UsageTab(props) {
        useLocaleRevision(ctx)
        const snapshot = localeSnapshot(ctx)
        const locale = snapshot.active
        const t = typeof props.t === 'function' ? props.t : boundT
        const [filter, setFilter] = useState('all')
        const [attempt, setAttempt] = useState(0)
        const [resuming, setResuming] = useState(() => new Set())
        const [resumeError, setResumeError] = useState(null)
        const overview = useOverview(ctx, attempt)
        const data = overview.data
        const plugins = Array.isArray(data?.plugins) ? data.plugins : []
        const summary = data?.summary ?? { bundles: 0, enabled: 0, failed: 0, unused: 0, suspicious: 0, unknown: 0 }
        const alerts = Array.isArray(data?.alerts) ? data.alerts : []
        const brakes = Array.isArray(data?.activeBrakes) ? data.activeBrakes : []
        const unattributedTools = Array.isArray(data?.unattributedTools) ? data.unattributedTools : []
        const alertConfig = data?.config?.alerts ?? { minCalls: 5, errorRatePercent: 30, slowMs: 10000 }
        const filteredPlugins = useMemo(() => plugins.filter(plugin => {
          if (filter === 'unused') return plugin.verdict === 'unused'
          if (filter === 'suspicious') return plugin.suspicious === true
          if (filter === 'unknown') return plugin.verdict === 'unknown'
          return true
        }), [filter, plugins])

        const refresh = () => setAttempt(value => value + 1)

        async function resumeBrake(brake) {
          const key = `${brake.sessionId}\u0000${brake.tool}`
          setResuming(previous => {
            const next = new Set(previous)
            next.add(key)
            return next
          })
          setResumeError(null)
          try {
            const resumeUrl = new URL('__plugin-usage/resume', document.baseURI).toString()
            const response = await fetch(resumeUrl, {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ sessionId: brake.sessionId, tool: brake.tool }),
            })
            if (!response.ok) {
              let detail = ''
              try {
                const body = await response.json()
                if (body?.error) detail = ` · ${body.error}`
              } catch {
                // The HTTP status is enough when the body is not JSON.
              }
              throw new Error(`HTTP ${response.status}${detail}`)
            }
            refresh()
          } catch (error) {
            setResumeError(error?.message || String(error))
          } finally {
            setResuming(previous => {
              const next = new Set(previous)
              next.delete(key)
              return next
            })
          }
        }

        function toolChip(tool) {
          const tone = tool.highErrors === true ? ' pum-tool-high' : tool.slow === true ? ' pum-tool-low' : ''
          const lastUsed = tool.lastUsedAt === null || tool.lastUsedAt === undefined
            ? t('never')
            : formatTime(tool.lastUsedAt, locale)
          const description = `${t('calls')} ${tool.calls} · ${t('errors')} ${tool.errors} · ${t('lastUsed')} ${lastUsed}`
          return h('span', {
            key: tool.name,
            className: `pum-tool${tone}`,
            title: description,
            'aria-label': `${tool.name}: ${description}`,
          },
          h('span', { className: 'pum-tool-name' }, tool.name),
          h('span', null, String(tool.calls)),
          tool.errors > 0 ? h('span', null, `×${tool.errors}`) : null,
          )
        }

        function pluginCard(plugin) {
          const rows = Array.isArray(plugin.rows) ? plugin.rows : []
          const tools = Array.isArray(plugin.tools) ? plugin.tools : []
          const diagnostics = Array.isArray(plugin.diagnostics) ? plugin.diagnostics : []
          const calls = plugin.calls ?? 0
          const badRecent = (plugin.recentCalls ?? 0) >= alertConfig.minCalls
            && (plugin.recentErrorRate ?? 0) * 100 > alertConfig.errorRatePercent
          const badges = []
          badges.push(badge(t(`status${plugin.status[0].toUpperCase()}${plugin.status.slice(1)}`), statusTone(plugin.status)))
          if (plugin.verdict === 'used') badges.push(badge(t('verdictUsed'), 'accent'))
          else if (plugin.verdict === 'unused') badges.push(badge(t('verdictUnused'), 'warn'))
          else if (plugin.verdict === 'unknown') badges.push(badge(t('verdictUnknown'), 'muted'))
          if (plugin.suspicious === true && plugin.verdict !== 'failed') badges.push(badge(t('suspicious'), 'error'))

          return h('article', { className: 'pum-card', key: plugin.name },
            h('div', { className: 'pum-card-head' },
              h('div', { className: 'pum-card-title-wrap' },
                h('h3', { className: 'pum-card-title' }, plugin.title || plugin.name),
                h('div', { className: 'pum-pkg' },
                  plugin.name,
                  plugin.version ? ` · v${plugin.version}` : '',
                ),
              ),
              h('div', { className: 'pum-badges' }, badges),
            ),
            plugin.description ? h('p', { className: 'pum-desc' }, plugin.description) : null,
            h('div', { className: 'pum-metrics' },
              metric(t('lastUsed'), plugin.lastUsedAt ? formatTime(plugin.lastUsedAt, locale) : t('never'), false),
              metric(t('calls'), String(calls), false),
              metric(t('errors'), String(plugin.errors ?? 0), (plugin.errors ?? 0) > 0),
              metric(t('recentErrorRate'), (plugin.recentCalls ?? 0) > 0 ? `${Math.round((plugin.recentErrorRate ?? 0) * 100)}%` : '—', badRecent),
              metric(t('avgLatency'), calls > 0 ? formatDuration(plugin.avgMs ?? 0) : '—', false),
              metric(t('maxLatency'), calls > 0 ? formatDuration(plugin.maxMs ?? 0) : '—', false),
            ),
            diagnostics.length > 0 ? h('div', { className: 'pum-diagnostics' }, diagnostics.map((diagnostic, index) =>
              h('div', { key: index }, diagnostic),
            )) : null,
            h('div', { className: 'pum-tools-block' },
              h('div', { className: 'pum-muted' }, t('tools')),
              tools.length > 0
                ? h('div', { className: 'pum-tools' }, tools.map(toolChip))
                : h('div', { className: 'pum-muted' }, t('noTools')),
            ),
            rows.length > 0 ? h('details', { className: 'pum-rows' },
              h('summary', null, `${t('rows')} (${rows.length})`),
              h('ul', null, rows.map((row, index) => h('li', { className: 'pum-row', key: `${row.rowId ?? row.moduleName ?? index}-${index}` },
                h('span', { className: 'pum-row-name' }, row.moduleName),
                h('span', null, phaseLabel(row, t)),
                row.diagnostic ? h('span', null, `· ${row.diagnostic}`) : null,
              ))),
            ) : null,
          )
        }

        const header = h('div', { className: 'pum-toolbar' },
          h('div', { className: 'pum-heading' },
            h('div', { className: 'pum-title' }, t('title')),
            data ? h('div', { className: 'pum-sub' },
              `${t('since')} ${formatTime(data.startedAt, locale)} · ${t('updated')} ${formatTime(data.generatedAt, locale)}`,
            ) : null,
          ),
          data ? h('button', { type: 'button', className: 'pum-btn', onClick: refresh }, t('refresh')) : null,
        )

        const style = h('style', { key: 'style' }, CSS)

        if (data === null) {
          return h('div', { className: 'pum-root', 'data-plugin-usage-tab': 'true' },
            style,
            header,
            overview.status === 'error'
              ? h('div', { className: 'pum-error-card', role: 'alert' },
                h('strong', null, t('loadError')),
                h('span', null, overview.error),
                h('div', null, h('button', { type: 'button', className: 'pum-btn', onClick: refresh }, t('retry'))),
              )
              : h('div', { className: 'pum-loading' }, t('loading')),
          )
        }

        const stats = [
          { key: 'enabled', label: t('summaryEnabled'), value: `${summary.enabled ?? 0} / ${summary.bundles ?? 0}`, tone: '' },
          { key: 'unused', label: t('summaryUnused'), value: String(summary.unused ?? 0), tone: (summary.unused ?? 0) > 0 ? ' pum-stat-warn' : '' },
          { key: 'suspicious', label: t('summarySuspicious'), value: String(summary.suspicious ?? 0), tone: (summary.suspicious ?? 0) > 0 ? ' pum-stat-error' : '' },
          { key: 'unknown', label: t('summaryUnknown'), value: String(summary.unknown ?? 0), tone: '' },
          { key: 'brakes', label: t('summaryBrakes'), value: String(brakes.length), tone: brakes.length > 0 ? ' pum-stat-warn' : '' },
        ]

        const filters = [
          ['all', t('filterAll')],
          ['unused', t('filterUnused')],
          ['suspicious', t('filterSuspicious')],
          ['unknown', t('filterUnknown')],
        ]

        return h('div', { className: 'pum-root', 'data-plugin-usage-tab': 'true' },
          style,
          header,
          overview.status === 'error' ? h('div', { className: 'pum-banner pum-banner-error', role: 'alert' },
            h('span', null, `${t('loadError')}: ${overview.error}`),
            h('button', { type: 'button', className: 'pum-btn', onClick: refresh }, t('retry')),
          ) : null,
          data.stateWarning ? h('div', { className: 'pum-banner pum-banner-warn' }, data.stateWarning) : null,
          h('div', { className: 'pum-summary' }, stats.map(stat => h('div', { className: `pum-stat${stat.tone}`, key: stat.key },
            h('div', { className: 'pum-stat-value' }, stat.value),
            h('div', { className: 'pum-stat-label' }, stat.label),
          ))),
          plugins.length > 0 ? h('div', { className: 'pum-filters', role: 'group' }, filters.map(([value, label]) => h('button', {
            type: 'button',
            key: value,
            className: 'pum-filter',
            'aria-pressed': filter === value,
            onClick: () => setFilter(value),
          }, label))) : null,
          h('section', { className: 'pum-section' },
            h('div', { className: 'pum-section-head' }, h('h3', { className: 'pum-section-title' }, t('brakesTitle'))),
            resumeError ? h('div', { className: 'pum-banner pum-banner-error', role: 'alert' }, `${t('resumeFailed')}: ${resumeError}`) : null,
            brakes.length > 0 ? h('ul', { className: 'pum-brake-list' }, brakes.map(brake => {
              const key = `${brake.sessionId}\u0000${brake.tool}`
              const busy = resuming.has(key)
              const reason = t(brake.reason === 'identical_repeats' ? 'reasonIdenticalRepeats' : 'reasonConsecutiveErrors')
              return h('li', { className: 'pum-brake', key },
                h('div', { className: 'pum-brake-main' },
                  h('div', { className: 'pum-brake-title' },
                    h('span', { className: 'pum-brake-tool' }, brake.tool),
                    h('span', null, reason),
                  ),
                  h('div', { className: 'pum-brake-meta' },
                    `${t('session')} ${brake.sessionLabel ?? brake.sessionId} · ${t('remaining')} ${formatDuration(brake.until - Date.now())}`,
                  ),
                ),
                h('button', {
                  type: 'button',
                  className: 'pum-btn',
                  disabled: busy,
                  onClick: () => { void resumeBrake(brake) },
                }, busy ? t('resuming') : t('resume')),
              )
            })) : h('div', { className: 'pum-muted' }, t('noBrakes')),
          ),
          plugins.length === 0
            ? h('div', { className: 'pum-empty' }, t('emptyPlugins'))
            : filteredPlugins.length === 0
              ? h('div', { className: 'pum-empty' }, t('emptyFilter'))
              : h('div', { className: 'pum-cards' }, filteredPlugins.map(pluginCard)),
          h('section', { className: 'pum-section' },
            h('div', { className: 'pum-section-head' },
              h('h3', { className: 'pum-section-title' }, t('unattributedTitle')),
              h('span', { className: 'pum-section-hint' }, t('unattributedHint')),
            ),
            unattributedTools.length > 0
              ? h('div', { className: 'pum-tool-scroll' }, h('div', { className: 'pum-tools' }, unattributedTools.map(toolChip)))
              : h('div', { className: 'pum-muted' }, t('noUnattributed')),
          ),
          h('section', { className: 'pum-section' },
            h('div', { className: 'pum-section-head' }, h('h3', { className: 'pum-section-title' }, t('alertsTitle'))),
            alerts.length === 0
              ? h('div', { className: 'pum-muted' }, t('noAlerts'))
              : h('ul', { className: 'pum-alert-list' }, alerts.map(alert => {
                const kind = alert.kind === 'loop' ? t('alertLoop') : alert.kind === 'error_rate' ? t('alertErrorRate') : t('alertSlow')
                const detail = alert.kind === 'loop'
                  ? t(alert.reason === 'identical_repeats' ? 'reasonIdenticalRepeats' : 'reasonConsecutiveErrors')
                  : alert.kind === 'slow' && Number.isFinite(alert.durationMs)
                    ? formatDuration(alert.durationMs)
                    : ''
                return h('li', { className: 'pum-alert', key: alert.id ?? `${alert.at}-${alert.tool}-${alert.kind}` },
                  h('span', { className: 'pum-alert-time' }, formatTime(alert.at, locale)),
                  h('span', { className: 'pum-alert-kind' }, kind),
                  h('span', { className: 'pum-alert-tool' }, alert.tool ?? '—'),
                  detail ? h('span', null, `· ${detail}`) : null,
                )
              })),
          ),
          h('div', { className: 'pum-notes' },
            h('div', { className: 'pum-notes-title' }, t('notesTitle')),
            h('ul', null,
              h('li', null, t('noteHistory')),
              h('li', null, t('noteAttribution')),
              h('li', null, t('noteBrake')),
            ),
          ),
        )
      }

      ctx.slots.inject('plugins.tab', () => ctx.slots.register({
        name: 'plugins.tab',
        id: 'plugin-usage',
        order: 20,
        label: () => boundT('tab'),
        locale: NS,
      }, UsageTab))
    }

    return {
      inject: ['slots', 'locale'],
      apply,
    }
  },
})
