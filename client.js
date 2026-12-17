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
        emptyPlugins: '当前没有可显示的已安装插件包。',
        summaryEnabled: '已启用 / 已安装',
        summaryUnused: '未使用候选',
        summarySuspicious: '疑似异常',
        summaryOverlaps: '功能重合',
        summaryUnknown: '归属未识别',
        summaryNoTools: '无工具可观测',
        summaryBrakes: '刹车中',
        filterAll: '全部',
        filterUnused: '未使用候选',
        filterSuspicious: '疑似异常',
        filterUnknown: '归属未识别',
        filterNoTools: '无工具可观测',
        emptyFilter: '这个筛选下没有插件。',
        statusEnabled: '已启用',
        statusDisabled: '已停用',
        statusFailed: '加载失败',
        statusUnknown: '状态未知',
        verdictUsed: '使用中',
        verdictUnused: '未使用候选',
        verdictUnknown: '归属未识别',
        verdictNoTools: '无工具可观测',
        suspicious: '疑似异常',
        lastUsed: '最近使用',
        never: '监测以来未使用',
        calls: '调用',
        errors: '错误',
        recentErrorRate: '各工具近 20 次合计错误率',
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
        noTools: '这类插件没有模型工具调用可观测（界面、主题等），不能按调用次数判断。',
        unattributedTitle: '未归属工具',
        unattributedHint: '这些工具无法可靠归到当前 profile 的插件包，或已不再注册；它们的调用量仍然被完整记录。',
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
        noteAttribution: '工具归属通过扫描插件包源码推测，可在配置里覆盖；界面类、技能类或没有工具调用的插件显示“无工具可观测”，有工具但没对上的显示“归属未识别”，都不等于没用。',
        noteBrake: '自动刹车只暂停当前会话里的那个工具，拦不住插件在 DSH 工具管线之外或请求发出前自己做的事。',
        loadTimeout: '读取超时，请重试',
        filtersLabel: '筛选插件',
        clearFilter: '清除筛选',
        hostNotice: '提示',
        recentShort: '近20次',
        slowShort: '慢',
        retiredTool: '已注销',
        resumeDenied: '没有权限恢复这个工具，请刷新页面或重新登录后再试。',
        resumeTimeout: '恢复请求超时，请重试。',
        noteSuspiciousA: '疑似异常 = 加载失败，或某工具最近 20 次中至少',
        noteSuspiciousB: '次调用且错误率超过',
        noteSuspiciousC: '%，或最慢耗时超过',
        noteSuspiciousD: '。',
        noteBrakePolicyA: '自动刹车：同一会话同一工具连续失败',
        noteBrakePolicyB: '次，或参数和结果相同的重复调用',
        noteBrakePolicyC: '次，就暂停该工具',
        noteBrakePolicyD: '，也可在面板里手动恢复。',
        noteBrakeOff: '自动刹车已关闭，只告警不暂停。',
        unknownToolsHint: '检测到工具注册迹象，但没对上当前工具；可在配置的 toolOwners 里指定工具名→包名，或打开插件页确认。',
        openPluginPage: '打开插件页',
        hintIncompatible: '与当前 DSH 版本不兼容。打开插件页更新；没有兼容版本就停用或卸载。',
        hintLoadFailed: '插件加载失败。打开插件页查看诊断，更新到兼容版本，或停用/卸载。',
        hintToolHealth: '疑似异常来自工具的近期错误或慢调用；打开插件页检查插件配置，必要时停用。',
        hintUnused: '自监测以来零调用；如果确认不需要，打开插件页停用或卸载。',
        hintUnknown: '工具归属未识别；可在配置里用 toolOwners 指定工具名→包名，或打开插件页确认它提供了什么。',
        issueTitle: '异常在哪',
        issueIncompatible: '版本不兼容',
        issueBundleError: '插件包错误',
        issueRowFailed: '插件行加载失败',
        issueHighErrors: '错误率偏高',
        issueSlow: '调用过慢',
        issueTool: '工具',
        issueRecentErrors: '最近错误',
        issueThreshold: '阈值',
        issueSlowest: '最慢',
        issuePlugin: '插件',
        issueRequires: '要求',
        issueCurrent: '当前',
        expandTools: '展开',
        collapseTools: '收起',
        enablePlugin: '启用',
        disablePlugin: '停用',
        toggling: '处理中…',
        toggleFailed: '切换插件状态失败',
        toggleDenied: '没有权限启用/停用插件，请刷新页面或重新登录。',
        toggleTimeout: '启用/停用请求超时，请重试。',
        ignore: '忽略',
        unignore: '取消忽略',
        ignored: '已忽略',
        ignoreHint: '忽略后不显示这个插件的疑似异常标记；不会停用插件，也不会关闭工具刹车和告警。',
        ignoreFailed: '更新忽略状态失败',
        ignoreTimeout: '更新忽略状态超时，请重试。',
        uninstall: '卸载',
        confirmUninstall: '确认卸载',
        uninstalling: '正在卸载…',
        uninstallHint: '会从当前 profile 移除这个插件包并停止它；不会清除历史使用统计。',
        uninstallFailed: '卸载插件失败',
        uninstallTimeout: '卸载请求超时，请稍后确认插件状态。',
        uninstallRestartRequired: '卸载已应用，但需要重启 DSH 才能完全清理。',
        toggleRestartRequired: '更改已保存，但需要重启 DSH 才能完全生效。',
        llmTitle: '模型调用',
        llmHint: '看门狗监控模型请求，不只是工具调用。',
        llmUnavailable: '当前 Host 没有可用的 LLM 服务，模型调用监控不可用。',
        llmDisabled: '模型调用监控已在插件配置里关闭。',
        llmEmpty: '还没有模型调用数据。',
        llmNoAlerts: '目前没有模型调用异常。',
        llmWindowCalls: '窗口内调用',
        llmWindowTokens: '窗口内总 token（含缓存）',
        llmAlerts: '模型异常',
        llmPausedCount: '已暂停会话',
        llmSessions: '最近会话',
        llmActiveSessions: '运行中会话',
        llmAlertTitle: '模型调用异常',
        llmAlertCoalesced: '条新的模型调用异常',
        llmOpenUsage: '打开 插件 → 使用情况 查看。',
        llmCallsWord: '次调用',
        llmTokensWord: 'token',
        llmEffectiveTokensWord: '有效 token',
        llmTotalTokensWord: '总 token（含缓存）',
        llmReasonNoProgress: '调用无进展',
        llmReasonIdleBurn: '空闲时仍调用模型',
        llmReasonTokenBurn: 'token 消耗过高',
        llmReasonStalled: '模型调用卡住',
        llmUsagePartial: '部分调用未返回用量',
        llmAutoPause: '自动暂停',
        llmAutoPauseHint: '开启后，命中模型调用异常会暂停该会话继续发模型请求，直到你手动恢复。',
        llmAutoPauseFailed: '切换自动暂停失败',
        llmResume: '恢复',
        llmResuming: '恢复中…',
        llmResumeFailed: '恢复模型调用失败',
        llmCopyIssueAction: '一键复制问题交给ai去解决',
        llmCopyHint: '点「一键复制问题交给ai去解决」会复制告警、原因、来源和候选插件，可直接粘贴给 AI；不会暂停会话或修改配置。',
        llmCopyFailed: '复制失败',
        llmCopiedShort: '已复制',
        pluginCopyIssueAction: '一键复制问题交给ai去解决',
        llmCauseLabel: '原因',
        llmOriginLabel: '来源',
        llmFixLabel: '解决',
        llmOriginAgentLoop: '会话主循环（推断）',
        llmOriginPurposePrefix: '用途',
        llmOriginUnknown: '未标注（可能是会话主循环或插件内部调用）',
        llmPurposeCompaction: '上下文压缩',
        llmNoProgressDetail: '调用之间没有新的用户消息或工具调用/结果推进（失败或中断的调用不计入）',
        llmIdleBurnDetail: '没有运行中的 agent 时仍发起了模型调用',
        llmTokenBurnDetail: '有效 token 达到阈值（不含缓存读取）',
        llmStalledDetail: '模型请求超过阈值没有任何新内容返回',
        llmFixNoProgress: '检查会话卡在哪一步；如果阈值过严，可在配置里调高 llmWatch.loopCalls。',
        llmFixIdleBurn: '检查空闲时是谁在发起模型调用；确认正常后可调高 llmWatch.idleCalls。',
        llmFixTokenBurn: '如果确认是正常长任务，可调高 llmWatch.tokenBudget 或 tokenCalls；否则先停掉当前任务。',
        llmFixStalled: '检查网络或提供方是否卡住，排除后重试。',
        llmCandidatesTitle: '候选来源插件（推断）',
        llmCandidatesHint: '根据已启用插件的源码是否调用模型 API 推断，不是本告警的确定调用方。停用前请确认。',
        llmCandidatesEmpty: '未在已启用的 profile 插件源码中发现直接调用模型 API；更可能是会话主循环或内置功能。',
        llmLeaderboardTitle: 'Token 用量排行',
        llmLeaderboardHint: '按会话累计的 provider 总 token（含缓存读取），前 10 名；无法精确归到插件。',
        llmLeaderboardEmpty: '还没有 token 用量数据。',
        usageLeaderboardTitle: '插件使用次数排行',
        usageLeaderboardHint: '按已归属到插件的工具调用次数排序，前 10 名；工具归属为源码推断，未归属调用不计入。',
        usageLeaderboardEmpty: '还没有已归属到插件的工具调用记录。',
        usageLeaderboardTimes: '次',
        overlapTitle: '功能重合',
        overlapHint: '根据已安装插件的名称、说明和工具推断可能的功能重合；只提示，不会停用插件。',
        overlapRemoteAccess: '远程访问',
        overlapAgentTeams: '多智能体团队',
        overlapDesktopAutomation: '桌面控制/自动化',
        overlapVision: '视觉/识图',
        overlapImageGeneration: '图片生成',
        overlapPluginMarket: '插件市场',
        llmDisableConfirm: '确认停用这个候选插件？它只是候选，停用会影响正在使用它的会话。',
        llmConfirmDisable: '确认停用',
        llmCancel: '取消',
        llmSecondsUnit: '秒',
        llmPaused: '已暂停，等待恢复',
        llmRunning: '运行中',
        llmIdle: '空闲',
        llmNotifyEnable: '开启桌面通知',
        llmNotifyTest: '发送测试通知',
        llmNotifyDenied: '桌面通知已被拒绝',
        llmNotifyUnsupported: '此环境不支持桌面通知',
        llmNotifyHint: '未开启桌面通知时，应用内仍会弹出提示。',
        llmNotifyTestTitle: '模型调用监视器',
        llmNotifyTestBody: '这是一条测试通知。',
        llmDismiss: '关闭',
        llmThresholdHint: '判定阈值可在插件配置的 llmWatch 里调整；token 阈值按有效 token（input + output，不含 cacheRead）计算。',
        llmAuthDenied: '没有权限修改模型监控设置，请刷新页面或重新登录。',
        llmRequestTimeout: '请求超时，请重试。',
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
        emptyPlugins: 'No installed plugin bundles are available to show for this profile.',
        summaryEnabled: 'Enabled / installed',
        summaryUnused: 'Unused candidates',
        summarySuspicious: 'Suspicious',
        summaryOverlaps: 'Feature overlaps',
        summaryUnknown: 'Ownership unresolved',
        summaryNoTools: 'No observable tools',
        summaryBrakes: 'Paused',
        filterAll: 'All',
        filterUnused: 'Unused candidates',
        filterSuspicious: 'Suspicious',
        filterUnknown: 'Ownership unresolved',
        filterNoTools: 'No observable tools',
        emptyFilter: 'No plugins match this filter.',
        statusEnabled: 'Enabled',
        statusDisabled: 'Disabled',
        statusFailed: 'Load failed',
        statusUnknown: 'Status unknown',
        verdictUsed: 'In use',
        verdictUnused: 'Unused candidate',
        verdictUnknown: 'Ownership unresolved',
        verdictNoTools: 'No observable tools',
        suspicious: 'Suspicious',
        lastUsed: 'Last used',
        never: 'Not used since monitoring began',
        calls: 'Calls',
        errors: 'Errors',
        recentErrorRate: 'Combined last-20 error rate',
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
        noTools: 'This plugin exposes no observable model tool calls (UI/theme etc.), so usage cannot be judged by call counts.',
        unattributedTitle: 'Unattributed tools',
        unattributedHint: 'These tools cannot be reliably assigned to a profile bundle, or are no longer registered; their calls are still recorded.',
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
        noteAttribution: 'Tool ownership is inferred from bundle sources and can be overridden in config. UI-only, skill-only, or tool-less plugins show "No observable tools"; plugins with tool signs that could not be matched show "Ownership unresolved". Neither means unused.',
        noteBrake: 'Auto-braking pauses only that tool in the current Session. It cannot stop work a plugin does outside the DSH tool pipeline or before a request is sent.',
        loadTimeout: 'The request timed out. Try again.',
        filtersLabel: 'Filter plugins',
        clearFilter: 'Clear filter',
        hostNotice: 'Notice',
        recentShort: 'Last 20',
        slowShort: 'Slow',
        retiredTool: 'Retired',
        resumeDenied: 'You cannot resume this tool. Refresh the page or sign in again and retry.',
        resumeTimeout: 'The resume request timed out. Try again.',
        noteSuspiciousA: 'Suspicious = a load failure, or a tool with at least ',
        noteSuspiciousB: ' recent calls and error rate above ',
        noteSuspiciousC: '%, or a slowest call above ',
        noteSuspiciousD: '.',
        noteBrakePolicyA: 'Auto-brake: after ',
        noteBrakePolicyB: ' consecutive errors for the same tool in one Session, or ',
        noteBrakePolicyC: ' identical repeated calls, that tool is paused for ',
        noteBrakePolicyD: ', or until resumed here.',
        noteBrakeOff: 'Auto-braking is off; alerts only.',
        unknownToolsHint: 'Tool registration signs were found but no current tool matched. Add a tool-name → package entry under toolOwners in config, or open the plugin page to check it.',
        openPluginPage: 'Open plugin page',
        hintIncompatible: 'Incompatible with this DSH version. Open the plugin page to update; if no compatible version exists, disable or uninstall it.',
        hintLoadFailed: 'The plugin failed to load. Open the plugin page for the diagnostic, update to a compatible version, or disable/uninstall it.',
        hintToolHealth: 'This flag comes from recent tool errors or slow calls. Check the plugin configuration on its page, and disable it if needed.',
        hintUnused: 'No calls since monitoring began. If you do not need it, open the plugin page to disable or uninstall it.',
        hintUnknown: 'Tool ownership was not identified. Add tool-name → package entries under toolOwners in config, or open the plugin page to see what it provides.',
        issueTitle: 'What is wrong',
        issueIncompatible: 'Incompatible version',
        issueBundleError: 'Bundle error',
        issueRowFailed: 'Plugin row failed',
        issueHighErrors: 'High error rate',
        issueSlow: 'Slow call',
        issueTool: 'tool',
        issueRecentErrors: 'recent errors',
        issueThreshold: 'threshold',
        issueSlowest: 'slowest',
        issuePlugin: 'plugin',
        issueRequires: 'requires',
        issueCurrent: 'current',
        expandTools: 'Expand',
        collapseTools: 'Collapse',
        enablePlugin: 'Enable',
        disablePlugin: 'Disable',
        toggling: 'Working…',
        toggleFailed: 'Could not change the plugin state',
        toggleDenied: 'You cannot enable or disable plugins. Refresh the page or sign in again.',
        toggleTimeout: 'The enable/disable request timed out. Try again.',
        ignore: 'Ignore',
        unignore: 'Unignore',
        ignored: 'Ignored',
        ignoreHint: 'Hides the suspicious marker for this plugin; the plugin stays enabled and tool brakes and alerts still apply.',
        ignoreFailed: 'Could not update the ignore state',
        ignoreTimeout: 'The ignore request timed out. Try again.',
        uninstall: 'Uninstall',
        confirmUninstall: 'Confirm uninstall',
        uninstalling: 'Uninstalling…',
        uninstallHint: 'Removes this plugin package from the current profile and stops it; historical usage statistics are kept.',
        uninstallFailed: 'Could not uninstall the plugin',
        uninstallTimeout: 'The uninstall request timed out. Check the plugin state.',
        uninstallRestartRequired: 'Uninstall applied; restart DSH to finish cleanup.',
        toggleRestartRequired: 'The change was saved, but DSH needs a restart to finish applying it.',
        llmTitle: 'Model calls',
        llmHint: 'The watchdog watches model requests, not only tool calls.',
        llmUnavailable: 'No LLM service is available on the Host, so model-call monitoring is unavailable.',
        llmDisabled: 'Model-call monitoring is disabled in the plugin config.',
        llmEmpty: 'No model-call data yet.',
        llmNoAlerts: 'No model-call anomalies yet.',
        llmWindowCalls: 'Calls in window',
        llmWindowTokens: 'Total tokens in window (incl. cache)',
        llmAlerts: 'Model anomalies',
        llmPausedCount: 'Paused sessions',
        llmSessions: 'Recent sessions',
        llmActiveSessions: 'Active sessions',
        llmAlertTitle: 'Model-call anomaly',
        llmAlertCoalesced: 'new model-call anomalies',
        llmOpenUsage: 'Open Plugins → Usage to review.',
        llmCallsWord: 'calls',
        llmTokensWord: 'tokens',
        llmEffectiveTokensWord: 'effective tokens',
        llmTotalTokensWord: 'total tokens (incl. cache)',
        llmReasonNoProgress: 'No progress between calls',
        llmReasonIdleBurn: 'Model calls while idle',
        llmReasonTokenBurn: 'High token burn',
        llmReasonStalled: 'Model call stalled',
        llmUsagePartial: 'Some calls reported no usage',
        llmAutoPause: 'Auto-pause',
        llmAutoPauseHint: 'When on, a model-call anomaly pauses further model requests for that session until you resume it.',
        llmAutoPauseFailed: 'Could not change auto-pause',
        llmResume: 'Resume',
        llmResuming: 'Resuming…',
        llmResumeFailed: 'Could not resume model calls',
        llmCopyIssueAction: 'Copy issue for AI to fix',
        llmCopyHint: 'Copy issue for AI to fix copies the alert, cause, origin, and candidate plugins. Paste it to an AI; it does not pause the session or change config.',
        llmCopyFailed: 'Could not copy',
        llmCopiedShort: 'Copied',
        pluginCopyIssueAction: 'Copy issue for AI to fix',
        llmCauseLabel: 'Cause',
        llmOriginLabel: 'Origin',
        llmFixLabel: 'Fix',
        llmOriginAgentLoop: 'session agent loop (inferred)',
        llmOriginPurposePrefix: 'Purpose',
        llmOriginUnknown: 'unmarked (could be the session agent loop or an internal plugin call)',
        llmPurposeCompaction: 'context compaction',
        llmNoProgressDetail: 'no new user message or tool call/result between calls (failed or aborted attempts excluded)',
        llmIdleBurnDetail: 'model calls while no agent was running',
        llmTokenBurnDetail: 'effective tokens reached the threshold (cache reads excluded)',
        llmStalledDetail: 'model request returned no new content past the stall threshold',
        llmFixNoProgress: 'Find where the session stalled; if the threshold is too strict, raise llmWatch.loopCalls.',
        llmFixIdleBurn: 'Check what makes model calls while idle; if that is expected, raise llmWatch.idleCalls.',
        llmFixTokenBurn: 'If this is a legitimate long task, raise llmWatch.tokenBudget or tokenCalls; otherwise stop the current task.',
        llmFixStalled: 'Check whether the network or provider is stuck, then retry.',
        llmCandidatesTitle: 'Candidate source plugins (inferred)',
        llmCandidatesHint: 'Inferred from whether an enabled plugin source calls a model API; this is not a confirmed caller for this alert. Confirm before disabling.',
        llmCandidatesEmpty: 'No enabled profile plugin source directly calls a model API; the source is more likely the session agent loop or a built-in feature.',
        llmLeaderboardTitle: 'Token usage leaderboard',
        llmLeaderboardHint: 'Top 10 sessions by provider-reported total tokens (including cached reads); cannot be attributed to a plugin.',
        llmLeaderboardEmpty: 'No token usage data yet.',
        usageLeaderboardTitle: 'Plugin usage leaderboard',
        usageLeaderboardHint: 'Top 10 plugins by attributed tool-call count; ownership is inferred and unattributed calls are excluded.',
        usageLeaderboardEmpty: 'No attributed plugin tool calls recorded yet.',
        usageLeaderboardTimes: 'calls',
        overlapTitle: 'Feature overlap',
        overlapHint: 'Possible overlaps inferred from installed plugin names, descriptions, and tools; informational only and does not disable plugins.',
        overlapRemoteAccess: 'Remote access',
        overlapAgentTeams: 'Multi-agent teams',
        overlapDesktopAutomation: 'Desktop automation',
        overlapVision: 'Vision',
        overlapImageGeneration: 'Image generation',
        overlapPluginMarket: 'Plugin marketplace',
        llmDisableConfirm: 'Disable this candidate plugin? It is only a candidate and disabling it affects sessions using it.',
        llmConfirmDisable: 'Disable',
        llmCancel: 'Cancel',
        llmSecondsUnit: 's',
        llmPaused: 'Paused until resumed',
        llmRunning: 'Running',
        llmIdle: 'Idle',
        llmNotifyEnable: 'Enable desktop notifications',
        llmNotifyTest: 'Send test notification',
        llmNotifyDenied: 'Desktop notifications are blocked',
        llmNotifyUnsupported: 'Desktop notifications are unavailable',
        llmNotifyHint: 'In-app notices still appear when desktop notifications are off.',
        llmNotifyTestTitle: 'Model call monitor',
        llmNotifyTestBody: 'This is a test notification.',
        llmDismiss: 'Dismiss',
        llmThresholdHint: 'Thresholds can be changed in the plugin config under llmWatch; token thresholds count effective tokens (input + output, excluding cacheRead).',
        llmAuthDenied: 'You cannot change model-monitor settings. Refresh the page or sign in again.',
        llmRequestTimeout: 'The request timed out. Try again.',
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
.pum-stat-action { cursor:pointer; text-align:left; font:inherit; color:inherit; }
.pum-stat-action:hover { background:var(--dsw-alias-bg-layer-2); }
.pum-stat-action:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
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
.pum-cards { display:flex; flex-direction:column; gap:12px; }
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
.pum-tool { display:inline-flex; align-items:center; flex-wrap:wrap; gap:4px 6px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; padding:3px 8px; font-size:11px; line-height:1.5; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-secondary); max-width:100%; overflow-wrap:anywhere; }
.pum-tool-name { color:var(--dsw-alias-label-primary); font-weight:500; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; }
.pum-tool-retired { color:var(--dsw-alias-label-caption); }
.pum-tool-high { border-color:var(--dsw-alias-state-error-primary); color:var(--dsw-alias-state-error-primary); }
.pum-tool-low { border-color:var(--dsw-alias-state-warn-primary); color:var(--dsw-alias-state-warn-primary); }
.pum-collapse { display:grid; grid-template-rows:0fr; transition:grid-template-rows 160ms ease-in-out; }
.pum-collapse.is-open { grid-template-rows:1fr; }
.pum-collapse-inner { overflow:hidden; }
.pum-muted { color:var(--dsw-alias-label-secondary); font-size:12px; }
.pum-rows { border-top:1px solid var(--dsw-alias-border-l1); padding-top:8px; }
.pum-rows summary { cursor:pointer; color:var(--dsw-alias-label-secondary); font-size:12px; }
.pum-rows ul { list-style:none; margin:6px 0 0; padding:0; display:flex; flex-direction:column; gap:4px; }
.pum-row { display:flex; flex-wrap:wrap; gap:4px 8px; font-size:11px; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.pum-row-name { color:var(--dsw-alias-label-primary); font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; }
.pum-section { display:flex; flex-direction:column; gap:8px; }
.pum-section-head { display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; }
.pum-section-head .pum-toggle { margin-left:auto; }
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
.pum-card-actions { display:flex; align-items:center; justify-content:flex-end; gap:10px; flex-wrap:wrap; border-top:1px solid var(--dsw-alias-border-l1); padding-top:8px; }
.pum-card-buttons { display:flex; align-items:center; justify-content:flex-end; gap:8px; flex-wrap:wrap; }
.pum-hint { flex:1 1 220px; color:var(--dsw-alias-label-secondary); font-size:12px; overflow-wrap:anywhere; }
.pum-tools-head { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
.pum-toggle { border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); border-radius:6px; padding:2px 8px; font:inherit; font-size:11px; line-height:1.5; cursor:pointer; }
.pum-toggle:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.pum-issues { border:1px solid var(--dsw-alias-state-error-primary); border-radius:8px; background:var(--dsw-alias-bg-layer-2); padding:10px 12px; display:flex; flex-direction:column; gap:6px; }
.pum-issues-title { color:var(--dsw-alias-state-error-primary); font-size:12px; font-weight:600; line-height:1.4; }
.pum-issues ul { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:5px; }
.pum-issues li { margin:0; padding:0; color:var(--dsw-alias-label-primary); font-size:12px; line-height:1.5; overflow-wrap:anywhere; }
.pum-empty { border:1px dashed var(--dsw-alias-border-l2); border-radius:10px; padding:18px 14px; text-align:center; color:var(--dsw-alias-label-secondary); font-size:12px; }
.pum-empty .pum-btn { margin-top:8px; }
.pum-error-card { border:1px solid var(--dsw-alias-state-error-primary); border-radius:10px; padding:12px; display:flex; flex-direction:column; gap:10px; color:var(--dsw-alias-state-error-primary); background:var(--dsw-alias-bg-layer-2); overflow-wrap:anywhere; }
.pum-loading { color:var(--dsw-alias-label-secondary); font-size:12px; padding:12px 0; }
@media (max-width:560px){ .pum-summary { grid-template-columns:repeat(2,minmax(0,1fr)); } .pum-card { padding:12px; } }
.pum-overlay { position:fixed; top:16px; right:16px; display:flex; flex-direction:column; gap:8px; width:min(360px, calc(100vw - 32px)); pointer-events:none; }
.pum-overlay-card { pointer-events:auto; background:var(--dsw-alias-bg-layer-1); border:1px solid var(--dsw-alias-border-l2); border-radius:12px; padding:10px 12px; display:flex; flex-direction:column; gap:6px; color:var(--dsw-alias-label-primary); font-size:12px; line-height:1.5; animation:pum-overlay-in 160ms ease-in-out; }
.pum-overlay-head { display:flex; align-items:flex-start; justify-content:space-between; gap:8px; }
.pum-overlay-title { font-weight:600; }
.pum-overlay-body { color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.pum-llm-section { gap:10px; }
.pum-llm-controls { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.pum-llm-hint { margin-top:-4px; }
.pum-switch { display:inline-flex; align-items:center; gap:8px; background:none; border:0; color:var(--dsw-alias-label-primary); font:inherit; font-size:12px; line-height:1.5; padding:0; cursor:pointer; }
.pum-switch:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; border-radius:4px; }
.pum-switch:disabled { opacity:.55; cursor:default; }
.pum-switch-track { position:relative; width:28px; height:16px; border:1px solid var(--dsw-alias-border-l2); border-radius:999px; background:var(--dsw-alias-bg-layer-2); flex:none; transition:background 160ms ease-in-out, border-color 160ms ease-in-out; }
.pum-switch.is-on .pum-switch-track { border-color:var(--dsw-alias-brand-primary); background:var(--dsw-alias-bg-layer-1); }
.pum-switch-thumb { position:absolute; top:1px; left:1px; width:12px; height:12px; border-radius:50%; background:var(--dsw-alias-label-secondary); transition:transform 160ms ease-in-out, background 160ms ease-in-out; }
.pum-switch.is-on .pum-switch-thumb { transform:translateX(12px); background:var(--dsw-alias-brand-primary); }
.pum-llm-alerts { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; max-height:360px; overflow:auto; }
.pum-llm-alert { display:flex; flex-wrap:wrap; align-items:baseline; gap:6px; padding:6px 0; border-top:1px solid var(--dsw-alias-border-l1); font-size:12px; }
.pum-llm-alert:first-child { border-top:0; }
.pum-llm-alert-time { color:var(--dsw-alias-label-secondary); }
.pum-llm-alert-reason { color:var(--dsw-alias-state-error-primary); }
.pum-llm-alert-meta { color:var(--dsw-alias-label-secondary); }
.pum-llm-alert-session { font-weight:500; overflow-wrap:anywhere; }
.pum-llm-alert-action { margin-left:auto; max-width:100%; white-space:normal; text-align:left; }
.pum-llm-alert-detail { flex-basis:100%; display:flex; align-items:flex-start; gap:6px; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:1.45; }
.pum-llm-alert-label { flex:none; color:var(--dsw-alias-label-primary); font-weight:500; }
.pum-llm-candidate-list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:4px; }
.pum-llm-candidate { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:5px 0; border-top:1px solid var(--dsw-alias-border-l1); }
.pum-llm-candidate:first-child { border-top:0; }
.pum-llm-candidate-main { display:flex; flex-direction:column; gap:1px; min-width:0; }
.pum-llm-candidate-title { font-size:12px; color:var(--dsw-alias-label-primary); }
.pum-llm-candidate-name { font-size:11px; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.pum-llm-candidate-actions { display:flex; gap:6px; flex-wrap:wrap; align-items:center; }
.pum-llm-candidate-confirm { flex-basis:100%; display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; color:var(--dsw-alias-label-secondary); font-size:12px; padding-top:4px; }
.pum-llm-leaderboard { display:flex; flex-direction:column; gap:6px; padding-top:4px; }
.pum-llm-leaderboard-head { display:flex; flex-direction:column; gap:2px; }
.pum-llm-leaderboard-title { margin:0; font-size:12px; font-weight:600; color:var(--dsw-alias-label-primary); }
.pum-llm-leaderboard-list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; }
.pum-llm-leaderboard-row { display:flex; align-items:baseline; gap:8px; padding:5px 0; border-top:1px solid var(--dsw-alias-border-l1); font-size:12px; }
.pum-llm-leaderboard-row:first-child { border-top:0; }
.pum-llm-leaderboard-rank { flex:none; min-width:18px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.pum-llm-leaderboard-session { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-primary); }
.pum-llm-leaderboard-metric { flex:none; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.pum-usage-leaderboard-list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; }
.pum-usage-leaderboard-row { display:flex; align-items:baseline; gap:8px; padding:6px 0; border-top:1px solid var(--dsw-alias-border-l1); font-size:12px; }
.pum-usage-leaderboard-row:first-child { border-top:0; }
.pum-usage-leaderboard-rank { flex:none; min-width:18px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.pum-usage-leaderboard-main { flex:1 1 auto; min-width:0; display:flex; flex-direction:column; gap:1px; }
.pum-usage-leaderboard-title { color:var(--dsw-alias-label-primary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.pum-usage-leaderboard-name { font-size:11px; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.pum-usage-leaderboard-count { flex:none; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.pum-overlap-list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; }
.pum-overlap-row { display:flex; align-items:baseline; gap:10px; padding:6px 0; border-top:1px solid var(--dsw-alias-border-l1); font-size:12px; }
.pum-overlap-row:first-child { border-top:0; }
.pum-overlap-label { flex:none; color:var(--dsw-alias-label-primary); font-weight:600; }
.pum-overlap-members { color:var(--dsw-alias-label-secondary); line-height:1.5; overflow-wrap:anywhere; }
.pum-overlap-member { border:0; background:none; padding:0; font:inherit; color:var(--dsw-alias-label-primary); text-decoration:underline; text-underline-offset:2px; cursor:pointer; }
.pum-overlap-member:focus-visible { outline:2px solid var(--dsw-alias-label-primary); outline-offset:2px; }
.pum-llm-pauses { display:flex; flex-direction:column; gap:6px; }
.pum-llm-pause { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:6px 0; border-top:1px solid var(--dsw-alias-border-l1); font-size:12px; }
.pum-llm-pause:first-child { border-top:0; }
@keyframes pum-overlay-in { from { opacity:0; transform:translateY(-4px); } to { opacity:1; transform:translateY(0); } }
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

    function formatNumber(value, locale) {
      const number = typeof value === 'number' && Number.isFinite(value) ? value : 0
      try {
        return number.toLocaleString(locale || undefined)
      } catch {
        return String(number)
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
        let inFlight = false
        const controllers = new Set()
        const overviewUrl = new URL('__plugin-usage/overview', document.baseURI).toString()
        async function load() {
          if (document.visibilityState === 'hidden' || inFlight) return
          inFlight = true
          const controller = new AbortController()
          controllers.add(controller)
          let timedOut = false
          const timeout = setTimeout(() => {
            timedOut = true
            controller.abort()
          }, 15000)
          try {
            const response = await fetch(overviewUrl, {
              signal: controller.signal,
              credentials: 'same-origin',
              headers: { accept: 'application/json' },
            })
            if (!response.ok) {
              let detail = ''
              try {
                const body = await response.json()
                if (typeof body?.error === 'string') detail = body.error
              } catch {
                // The HTTP status is enough when the body is not JSON.
              }
              throw new Error(`HTTP ${response.status}${detail ? ` · ${detail}` : ''}`)
            }
            const data = await response.json()
            if (active) setOverview({ status: 'ready', data, error: null })
          } catch (error) {
            if (!active) return
            if (error?.name === 'AbortError' && !timedOut) return
            setOverview(previous => ({
              ...previous,
              status: 'error',
              error: timedOut ? 'TIMEOUT' : (error?.message || String(error)),
            }))
          } finally {
            clearTimeout(timeout)
            controllers.delete(controller)
            inFlight = false
          }
        }
        void load()
        const timer = setInterval(() => { void load() }, 3000)
        const onVisibility = () => {
          if (document.visibilityState === 'visible') void load()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          active = false
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisibility)
          for (const controller of controllers) controller.abort()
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

      const LLM_REASON_KEYS = {
        no_progress: 'llmReasonNoProgress',
        idle_burn: 'llmReasonIdleBurn',
        token_burn: 'llmReasonTokenBurn',
        stalled: 'llmReasonStalled',
      }
      const LLM_PURPOSE_KEYS = {
        compaction: 'llmPurposeCompaction',
      }
      const FEED_STORAGE_KEY = 'pum.llm.feed.v1'
      const NOTIFY_LEDGER_KEY = 'pum.llm.notify.v1'
      const memoryStorage = new Map()
      const noticeState = { items: [], sequence: 0 }
      const noticeListeners = new Set()

      function readJsonStorage(storageName, key) {
        try {
          const raw = window[storageName].getItem(key)
          if (raw !== null) return JSON.parse(raw)
        } catch {
          // Fall back to this window's memory below.
        }
        return memoryStorage.get(`${storageName}:${key}`) ?? null
      }

      function writeJsonStorage(storageName, key, value) {
        memoryStorage.set(`${storageName}:${key}`, value)
        try {
          window[storageName].setItem(key, JSON.stringify(value))
        } catch {
          // Private mode or storage denial: keep the in-memory copy.
        }
      }

      function readNotificationPermission() {
        if (typeof window === 'undefined' || typeof window.Notification !== 'function') return 'unsupported'
        try {
          const permission = window.Notification.permission
          return permission === 'granted' || permission === 'denied' ? permission : 'default'
        } catch {
          return 'unsupported'
        }
      }

      function showDesktopNotification(title, body) {
        if (readNotificationPermission() !== 'granted') return false
        try {
          const notification = new window.Notification(title, { body })
          notification.onclick = () => {
            try {
              window.focus()
              notification.close()
            } catch {
              // Best effort only.
            }
          }
          return true
        } catch {
          return false
        }
      }

      function desktopNotified(feedId, latestId) {
        const ledger = readJsonStorage('localStorage', NOTIFY_LEDGER_KEY)
        return ledger !== null && ledger.feedId === feedId
          && Number.isSafeInteger(ledger.after) && ledger.after >= latestId
      }

      async function notifyDesktopOnce(feedId, latestId, title, body) {
        if (readNotificationPermission() !== 'granted') return
        const deliver = async () => {
          if (desktopNotified(feedId, latestId)) return
          if (showDesktopNotification(title, body)) {
            writeJsonStorage('localStorage', NOTIFY_LEDGER_KEY, { feedId, after: latestId })
          }
        }
        try {
          if (typeof window.navigator?.locks?.request === 'function') {
            await window.navigator.locks.request(`pum-llm-notify-${feedId}`, deliver)
          } else {
            await deliver()
          }
        } catch {
          // Notifications are best-effort; the in-app notice is already shown.
        }
      }

      function llmReasonsText(reasons, t) {
        if (!Array.isArray(reasons)) return ''
        return reasons.map(reason => {
          const key = LLM_REASON_KEYS[reason]
          return key === undefined ? String(reason) : t(key)
        }).join(' · ')
      }

      function llmFreshTokens(alert) {
        const stored = Number(alert?.freshTokens)
        if (Number.isFinite(stored) && stored >= 0) return Math.trunc(stored)
        return Math.max(0, (Number(alert?.inputTokens) || 0) + (Number(alert?.outputTokens) || 0))
      }

      function llmAlertCause(alert, t) {
        const reasons = Array.isArray(alert?.reasons) ? alert.reasons : []
        const parts = []
        if (reasons.includes('no_progress')) {
          parts.push(`${alert.attempts ?? 0} ${t('llmCallsWord')} · ${t('llmNoProgressDetail')}`)
        }
        if (reasons.includes('idle_burn')) parts.push(t('llmIdleBurnDetail'))
        if (reasons.includes('token_burn')) {
          parts.push(`${llmFreshTokens(alert)} ${t('llmEffectiveTokensWord')} · ${t('llmTokenBurnDetail')}`)
        }
        if (reasons.includes('stalled')) {
          const ms = alert.stall?.longestMs ?? alert.stall?.thresholdMs ?? alert.thresholds?.stallMs
          const seconds = typeof ms === 'number' && Number.isFinite(ms) && ms > 0
            ? Math.max(1, Math.ceil(ms / 1000))
            : null
          parts.push(seconds === null
            ? t('llmStalledDetail')
            : `${seconds} ${t('llmSecondsUnit')} · ${t('llmStalledDetail')}`)
        }
        return parts.join(' · ')
      }

      function llmAlertFix(alert, t) {
        const reasons = Array.isArray(alert?.reasons) ? alert.reasons : []
        const fixes = []
        if (reasons.includes('no_progress')) fixes.push(t('llmFixNoProgress'))
        if (reasons.includes('idle_burn')) fixes.push(t('llmFixIdleBurn'))
        if (reasons.includes('token_burn')) fixes.push(t('llmFixTokenBurn'))
        if (reasons.includes('stalled')) fixes.push(t('llmFixStalled'))
        return [...new Set(fixes)].join(' ')
      }

      function llmAlertMeta(alert, t, locale) {
        const partial = alert?.partialUsage ? ` · ${t('llmUsagePartial')}` : ''
        return `${alert?.attempts ?? 0} ${t('llmCallsWord')} · ${formatNumber(llmFreshTokens(alert), locale)} ${t('llmEffectiveTokensWord')} · ${formatNumber(alert?.totalTokens ?? 0, locale)} ${t('llmTotalTokensWord')}${partial}`
      }

      function llmAlertOrigin(alert, t) {
        const parts = []
        if (typeof alert?.agentLoopCalls === 'number' && alert.agentLoopCalls > 0) {
          parts.push(t('llmOriginAgentLoop'))
        }
        const purposes = (Array.isArray(alert?.purposes) ? alert.purposes : []).map(purpose => {
          const key = LLM_PURPOSE_KEYS[purpose]
          return key === undefined ? purpose : t(key)
        })
        if (purposes.length > 0) {
          parts.push(`${t('llmOriginPurposePrefix')}: ${purposes.join(' · ')}`)
        }
        return parts.length > 0 ? parts.join(' · ') : t('llmOriginUnknown')
      }

      function llmIssueReport(alert, t, { locale, thresholds, candidates } = {}) {
        const chinese = String(locale ?? '').toLowerCase().startsWith('zh')
        const when = Number.isFinite(alert?.createdAt) ? new Date(alert.createdAt).toISOString() : 'unknown'
        const session = alert?.sessionLabel ?? alert?.sessionId ?? '—'
        const rawReasons = Array.isArray(alert?.reasons) ? alert.reasons.join(', ') : ''
        const reasonLabels = llmReasonsText(alert?.reasons, t)
        const origin = llmAlertOrigin(alert, t)
        const cause = llmAlertCause(alert, t)
        const fix = llmAlertFix(alert, t)
        const counts = `attempts=${alert?.attempts ?? 0}, completed=${alert?.completed ?? 0}, failed=${alert?.failed ?? 0}, aborted=${alert?.aborted ?? 0}, inputTokens=${alert?.inputTokens ?? 0}, outputTokens=${alert?.outputTokens ?? 0}, effectiveTokens=${llmFreshTokens(alert)}, totalTokens=${alert?.totalTokens ?? 0}${alert?.partialUsage ? ', partialUsage=true' : ''}`
        const candidateLines = (Array.isArray(candidates) ? candidates : []).map(candidate =>
          `- ${candidate.title ?? candidate.name} (${candidate.name})`)
        const candidatesText = candidateLines.length > 0
          ? candidateLines
          : [chinese ? '- 未扫描到直接调用模型 API 的已启用插件' : '- No enabled profile plugin source directly calls a model API']
        const thresholdLines = thresholds === undefined || thresholds === null
          ? []
          : [chinese ? `当前阈值：${JSON.stringify(thresholds)}` : `Current thresholds: ${JSON.stringify(thresholds)}`]
        const basisLines = [
          chinese
            ? 'Token 口径：有效 token = inputTokens + outputTokens（不含 cacheRead）；totalTokens 含缓存读取。'
            : 'Token basis: effective tokens = inputTokens + outputTokens (cacheRead excluded); totalTokens includes cached reads.',
        ]
        const lines = chinese
          ? [
            '我在 DSH 里遇到模型调用异常，请根据下面的监控信息帮我定位原因，并给出可执行的修复方案。',
            '',
            `告警时间：${when}`,
            `会话：${session} (${alert?.sessionId ?? ''})`,
            `原因代码：${rawReasons || '未知'}`,
            `原因说明：${reasonLabels || '未知'}`,
            `原因细节：${cause || '无'}`,
            `排查建议：${fix || '无'}`,
            `来源：${origin}`,
            `统计：${counts}`,
            ...thresholdLines,
            ...basisLines,
            '',
            '已安装插件的候选来源（按源码是否调用模型 API 推断，不保证准确，也不是本告警的确定调用方）：',
            ...candidatesText,
            '',
            '请先判断异常来自会话主循环、上下文压缩、其它内部调用，还是某个插件/服务在重复调用模型；如果能定位到具体插件或功能，请给出证据和最小修复步骤；不能确认时请明确说明需要补充哪些日志或配置。不要重置数据，也不要在没有说明影响的情况下停用插件。',
          ]
          : [
            'I am seeing model-call anomalies in DSH. Use the monitoring details below to identify the cause and give me a concrete fix.',
            '',
            `Alert time: ${when}`,
            `Session: ${session} (${alert?.sessionId ?? ''})`,
            `Reason codes: ${rawReasons || 'unknown'}`,
            `Reason: ${reasonLabels || 'unknown'}`,
            `Causal details: ${cause || 'none'}`,
            `Suggested investigation: ${fix || 'none'}`,
            `Origin: ${origin}`,
            `Counts: ${counts}`,
            ...thresholdLines,
            ...basisLines,
            '',
            'Candidate installed plugins (inferred from whether the plugin source calls a model API; not confirmed callers for this alert):',
            ...candidatesText,
            '',
            'First decide whether this comes from the session agent loop, context compaction, another internal call, or a plugin/service repeatedly calling the model. If you can identify a specific plugin or feature, show the evidence and the smallest safe fix; if you cannot confirm it, say what logs or config I should check. Do not reset data or disable plugins without explaining the impact.',
          ]
        return lines.join('\n')
      }

      function copyTextToClipboard(text) {
        if (typeof window === 'undefined') return Promise.reject(new Error('clipboard unavailable'))
        if (window.navigator?.clipboard?.writeText !== undefined) {
          return window.navigator.clipboard.writeText(text)
        }
        return new Promise((resolve, reject) => {
          try {
            const area = document.createElement('textarea')
            area.value = text
            area.setAttribute('readonly', '')
            area.style.position = 'fixed'
            area.style.top = '-1000px'
            area.style.opacity = '0'
            document.body.appendChild(area)
            area.select()
            const copied = document.execCommand('copy')
            area.remove()
            if (copied) resolve()
            else reject(new Error('copy command was rejected'))
          } catch (error) {
            reject(error)
          }
        })
      }

      function llmAlertSummary(alert, t) {
        const session = typeof alert.sessionLabel === 'string' && alert.sessionLabel.length > 0
          ? alert.sessionLabel
          : (typeof alert.sessionId === 'string' ? `${alert.sessionId.slice(0, 8)}…` : '')
        const parts = []
        if (session.length > 0) parts.push(session)
        const reasons = llmReasonsText(alert.reasons, t)
        if (reasons.length > 0) parts.push(reasons)
        parts.push(`${alert.attempts ?? 0} ${t('llmCallsWord')}`)
        parts.push(`${llmFreshTokens(alert)} ${t('llmEffectiveTokensWord')}`)
        if (alert.partialUsage) parts.push(t('llmUsagePartial'))
        return parts.join(' · ')
      }

      function addNotice(title, body) {
        noticeState.sequence += 1
        noticeState.items = [{ id: noticeState.sequence, title, body }, ...noticeState.items].slice(0, 3)
        for (const listener of noticeListeners) listener()
      }

      function dismissNotice(id) {
        noticeState.items = noticeState.items.filter(item => item.id !== id)
        for (const listener of noticeListeners) listener()
      }

      function subscribeNotices(listener) {
        noticeListeners.add(listener)
        return () => noticeListeners.delete(listener)
      }

      function LlmOverlay() {
        useLocaleRevision(ctx)
        const [items, setItems] = useState(() => noticeState.items)
        useEffect(() => subscribeNotices(() => setItems(noticeState.items)), [])
        useEffect(() => {
          if (items.length === 0) return undefined
          const timers = items.map(item => setTimeout(() => dismissNotice(item.id), 20000))
          return () => {
            for (const timer of timers) clearTimeout(timer)
          }
        }, [items])
        if (items.length === 0) return null
        return h('div', { className: 'pum-overlay', 'aria-live': 'polite' },
          h('style', { key: 'style' }, CSS),
          items.map(item => h('div', { className: 'pum-overlay-card', key: item.id, role: 'status' },
            h('div', { className: 'pum-overlay-head' },
              h('div', { className: 'pum-overlay-title' }, item.title),
              h('button', {
                type: 'button',
                className: 'pum-toggle',
                onClick: () => dismissNotice(item.id),
              }, boundT('llmDismiss')),
            ),
            h('div', { className: 'pum-overlay-body' }, item.body),
          )),
        )
      }

      ctx.effect(() => {
        let stopped = false
        let timer = null
        let controller = null
        let failures = 0
        async function poll() {
          if (stopped) return
          controller = new AbortController()
          const timeout = setTimeout(() => {
            controller?.abort()
          }, 15000)
          try {
            const stored = readJsonStorage('sessionStorage', FEED_STORAGE_KEY)
            const url = new URL('__plugin-usage/llm/feed', document.baseURI)
            if (stored !== null && typeof stored.feedId === 'string' && Number.isSafeInteger(stored.after)) {
              url.searchParams.set('feedId', stored.feedId)
              url.searchParams.set('after', String(stored.after))
            }
            const response = await fetch(url.toString(), {
              credentials: 'same-origin',
              headers: { accept: 'application/json' },
              signal: controller.signal,
            })
            if (!response.ok) {
              failures += 1
              return
            }
            const payload = await response.json()
            if (typeof payload?.feedId !== 'string' || !Number.isSafeInteger(payload?.latestAlertId)) {
              throw new Error('invalid LLM feed payload')
            }
            failures = 0
            if (stopped) return
            const feedId = payload.feedId
            const latestId = Math.max(0, payload.latestAlertId)
            const baseline = stored === null
              || stored.feedId !== feedId
              || !Number.isSafeInteger(stored.after)
            if (baseline) {
              writeJsonStorage('sessionStorage', FEED_STORAGE_KEY, { feedId, after: latestId })
              return
            }
            const alerts = Array.isArray(payload.alerts) ? payload.alerts : []
            const newCount = Number.isSafeInteger(payload.newCount) ? payload.newCount : alerts.length
            if (newCount === 0) {
              if (latestId !== stored.after) {
                writeJsonStorage('sessionStorage', FEED_STORAGE_KEY, { feedId, after: latestId })
              }
              return
            }
            const t = boundT
            const title = t('llmAlertTitle')
            const body = newCount > 1 || alerts.length > 1
              ? `${newCount} ${t('llmAlertCoalesced')} · ${t('llmOpenUsage')}`
              : llmAlertSummary(alerts[0] ?? {}, t)
            addNotice(title, body)
            await notifyDesktopOnce(feedId, latestId, title, body)
            writeJsonStorage('sessionStorage', FEED_STORAGE_KEY, { feedId, after: latestId })
          } catch (error) {
            if (error?.name === 'AbortError' && stopped) return
            failures += 1
            // Keep the cursor and retry on the next interval.
          } finally {
            clearTimeout(timeout)
            controller = null
            const delay = failures > 0
              ? Math.min(60000, 5000 * (2 ** (failures - 1)))
              : 5000
            if (!stopped) timer = setTimeout(() => { void poll() }, delay)
          }
        }
        timer = setTimeout(() => { void poll() }, 1000)
        return () => {
          stopped = true
          if (timer !== null) clearTimeout(timer)
          controller?.abort()
        }
      }, 'plugin-usage-monitor: llm alert poller')

      function badge(label, tone) {
        return h('span', { className: `pum-badge pum-badge-${tone}` }, label)
      }

      function metric(label, value, bad) {
        return h('span', { className: bad ? 'pum-metric pum-metric-bad' : 'pum-metric' },
          h('span', null, label),
          h('span', { className: 'pum-metric-value' }, value),
        )
      }

      function ToolsPanel({ label, tools, renderChip, idPrefix, t }) {
        const [open, setOpen] = useState(tools.length <= 6)
        const listId = `${idPrefix}-tools`
        return h('div', { className: 'pum-tools-block' },
          h('div', { className: 'pum-tools-head' },
            h('div', { className: 'pum-muted' }, `${label} (${tools.length})`),
            h('button', {
              type: 'button',
              className: 'pum-toggle',
              'aria-expanded': open,
              'aria-controls': listId,
              onClick: () => setOpen(value => !value),
            }, open ? t('collapseTools') : t('expandTools')),
          ),
          h('div', { id: listId, className: `pum-collapse${open ? ' is-open' : ''}`, 'aria-hidden': !open },
            h('div', { className: 'pum-collapse-inner' },
              h('div', { className: 'pum-tools' }, tools.map(renderChip)),
            ),
          ),
        )
      }

      function UsageTab(props) {
        useLocaleRevision(ctx)
        const snapshot = localeSnapshot(ctx)
        const locale = snapshot.active
        const t = typeof props?.t === 'function' ? props.t : boundT
        const openPackage = typeof props?.openPackage === 'function' ? props.openPackage : null
        const [filter, setFilter] = useState('all')
        const [attempt, setAttempt] = useState(0)
        const [resuming, setResuming] = useState(() => new Set())
        const [resumeError, setResumeError] = useState(null)
        const [toggling, setToggling] = useState(() => new Set())
        const [ignoring, setIgnoring] = useState(() => new Set())
        const [uninstalling, setUninstalling] = useState(() => new Set())
        const [actionFeedback, setActionFeedback] = useState(null)
        const [showUnattributed, setShowUnattributed] = useState(false)
        const [notificationPermission, setNotificationPermission] = useState(() => readNotificationPermission())
        const [llmSettingsBusy, setLlmSettingsBusy] = useState(false)
        const [llmResuming, setLlmResuming] = useState(() => new Set())
        const [llmCopiedId, setLlmCopiedId] = useState(null)
        const [pluginCopiedName, setPluginCopiedName] = useState(null)
        const [llmConfirmDisable, setLlmConfirmDisable] = useState(null)
        const [uninstallConfirm, setUninstallConfirm] = useState(null)
        const overview = useOverview(ctx, attempt)
        const data = overview.data
        const plugins = Array.isArray(data?.plugins) ? data.plugins : []
        const summary = data?.summary ?? { bundles: 0, enabled: 0, failed: 0, unused: 0, suspicious: 0, unknown: 0, noTools: 0 }
        const featureOverlaps = Array.isArray(data?.featureOverlaps) ? data.featureOverlaps : []
        const alerts = Array.isArray(data?.alerts) ? data.alerts : []
        const brakes = Array.isArray(data?.activeBrakes) ? data.activeBrakes : []
        const unattributedTools = Array.isArray(data?.unattributedTools) ? data.unattributedTools : []
        const alertConfig = data?.config?.alerts ?? { minCalls: 5, errorRatePercent: 30, slowMs: 10000 }
        const autoBrakeConfig = data?.config?.autoBrake ?? {
          enabled: true, consecutiveErrors: 3, identicalRepeats: 4, cooldownMs: 600000,
        }
        const filteredPlugins = useMemo(() => plugins.filter(plugin => {
          if (filter === 'unused') return plugin.verdict === 'unused'
          if (filter === 'suspicious') return plugin.suspicious === true && plugin.ignored !== true
          if (filter === 'no_tools') return plugin.verdict === 'no_tools'
          if (filter === 'unknown') return plugin.verdict === 'unknown'
          return true
        }), [filter, plugins])

        function pluginAnchorId(name) {
          return `pum-${String(name).replace(/[^A-Za-z0-9_-]/g, '-')}`
        }

        function scrollToId(id) {
          const target = document.getElementById(id)
          if (target !== null) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }

        function jumpToPlugin(plugin) {
          setFilter('all')
          setTimeout(() => scrollToId(pluginAnchorId(plugin.name)), 0)
        }

        useEffect(() => {
          if (resumeError === null || overview.status !== 'ready') return
          const stillThere = (overview.data?.activeBrakes ?? []).some(brake =>
            `${brake.sessionId}\u0000${brake.tool}` === resumeError.key,
          )
          if (!stillThere) setResumeError(null)
        }, [overview, resumeError])

        const refresh = () => setAttempt(value => value + 1)
        const loadErrorText = overview.error === 'TIMEOUT' ? t('loadTimeout') : overview.error

        async function resumeBrake(brake) {
          const key = `${brake.sessionId}\u0000${brake.tool}`
          setResuming(previous => {
            const next = new Set(previous)
            next.add(key)
            return next
          })
          setResumeError(null)
          const controller = new AbortController()
          let timedOut = false
          const timeout = setTimeout(() => {
            timedOut = true
            controller.abort()
          }, 15000)
          try {
            const resumeUrl = new URL('__plugin-usage/resume', document.baseURI).toString()
            const response = await fetch(resumeUrl, {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ sessionId: brake.sessionId, tool: brake.tool }),
              signal: controller.signal,
            })
            if (response.status === 404) {
              refresh()
              return
            }
            if (!response.ok) {
              let detail = ''
              try {
                const body = await response.json()
                if (typeof body?.error === 'string') detail = ` · ${body.error}`
              } catch {
                // The HTTP status is enough when the body is not JSON.
              }
              if (response.status === 401 || response.status === 403) throw new Error(t('resumeDenied'))
              throw new Error(`${t('resumeFailed')} · HTTP ${response.status}${detail}`)
            }
            refresh()
          } catch (error) {
            if (error?.name === 'AbortError') {
              if (timedOut) setResumeError({ key, message: t('resumeTimeout') })
            } else {
              setResumeError({ key, message: error?.message || String(error) })
            }
          } finally {
            clearTimeout(timeout)
            setResuming(previous => {
              const next = new Set(previous)
              next.delete(key)
              return next
            })
          }
        }

        async function toggleBundle(plugin) {
          const key = plugin.name
          const targetEnabled = plugin.enabled !== true
          setToggling(previous => {
            const next = new Set(previous)
            next.add(key)
            return next
          })
          setActionFeedback(null)
          const controller = new AbortController()
          let timedOut = false
          const timeout = setTimeout(() => {
            timedOut = true
            controller.abort()
          }, 30000)
          try {
            const toggleUrl = new URL('__plugin-usage/toggle', document.baseURI).toString()
            const response = await fetch(toggleUrl, {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ name: key, enabled: targetEnabled }),
              signal: controller.signal,
            })
            let body = null
            try {
              body = await response.json()
            } catch {
              // The HTTP status is enough when the body is not JSON.
            }
            if (!response.ok) {
              if (response.status === 401 || response.status === 403) throw new Error(t('toggleDenied'))
              const detail = typeof body?.error === 'string' ? ` · ${body.error}` : ''
              throw new Error(`${t('toggleFailed')} · HTTP ${response.status}${detail}`)
            }
            const result = body?.result
            if (result?.application === 'failed' || result?.application === 'overridden' || result?.application === 'cancelled') {
              const errorDetail = typeof result.error?.diagnostic === 'string' && result.error.diagnostic.length > 0
                ? result.error.diagnostic
                : (typeof result.error?.code === 'string' ? result.error.code : '')
              const warningDetail = Array.isArray(result.warnings) && result.warnings.length > 0 ? result.warnings[0] : ''
              const detail = errorDetail || warningDetail
              throw new Error(`${t('toggleFailed')} · ${result.application}${detail ? ` · ${detail}` : ''}`)
            }
            if (result?.application === 'restart-required') {
              setActionFeedback({ tone: 'warn', message: t('toggleRestartRequired') })
            }
            refresh()
            setTimeout(refresh, 1200)
          } catch (error) {
            if (error?.name === 'AbortError') {
              if (timedOut) setActionFeedback({ tone: 'error', message: t('toggleTimeout') })
            } else {
              setActionFeedback({ tone: 'error', message: error?.message || String(error) })
            }
          } finally {
            clearTimeout(timeout)
            setToggling(previous => {
              const next = new Set(previous)
              next.delete(key)
              return next
            })
          }
        }

        async function toggleIgnore(plugin) {
          const key = plugin.name
          const targetIgnored = plugin.ignored !== true
          setIgnoring(previous => {
            const next = new Set(previous)
            next.add(key)
            return next
          })
          setActionFeedback(null)
          const controller = new AbortController()
          let timedOut = false
          const timeout = setTimeout(() => {
            timedOut = true
            controller.abort()
          }, 30000)
          try {
            const ignoreUrl = new URL('__plugin-usage/ignore', document.baseURI).toString()
            const response = await fetch(ignoreUrl, {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ name: key, ignored: targetIgnored }),
              signal: controller.signal,
            })
            if (!response.ok) {
              let body = null
              try {
                body = await response.json()
              } catch {
                // The HTTP status is enough when the body is not JSON.
              }
              const detail = typeof body?.error === 'string' ? ` · ${body.error}` : ''
              throw new Error(`${t('ignoreFailed')} · HTTP ${response.status}${detail}`)
            }
            refresh()
          } catch (error) {
            if (error?.name === 'AbortError') {
              if (timedOut) setActionFeedback({ tone: 'error', message: t('ignoreTimeout') })
            } else {
              setActionFeedback({ tone: 'error', message: error?.message || String(error) })
            }
          } finally {
            clearTimeout(timeout)
            setIgnoring(previous => {
              const next = new Set(previous)
              next.delete(key)
              return next
            })
          }
        }

        async function uninstallPlugin(plugin) {
          const key = plugin.name
          setUninstalling(previous => {
            const next = new Set(previous)
            next.add(key)
            return next
          })
          setActionFeedback(null)
          const controller = new AbortController()
          let timedOut = false
          const timeout = setTimeout(() => {
            timedOut = true
            controller.abort()
          }, 120000)
          try {
            const uninstallUrl = new URL('__plugin-usage/uninstall', document.baseURI).toString()
            const response = await fetch(uninstallUrl, {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ name: key }),
              signal: controller.signal,
            })
            let body = null
            try {
              body = await response.json()
            } catch {
              // The HTTP status is enough when the body is not JSON.
            }
            if (!response.ok) {
              const detail = typeof body?.error === 'string' ? ` · ${body.error}` : ''
              throw new Error(`${t('uninstallFailed')} · HTTP ${response.status}${detail}`)
            }
            const result = body?.result
            if (result?.application === 'failed' || result?.application === 'overridden' || result?.application === 'cancelled') {
              const errorDetail = typeof result.error?.diagnostic === 'string' && result.error.diagnostic.length > 0
                ? result.error.diagnostic
                : (typeof result.error?.code === 'string' ? result.error.code : '')
              const warningDetail = Array.isArray(result.warnings) && result.warnings.length > 0 ? result.warnings[0] : ''
              const detail = errorDetail || warningDetail
              throw new Error(`${t('uninstallFailed')} · ${result.application}${detail ? ` · ${detail}` : ''}`)
            }
            if (result?.application === 'restart-required') {
              setActionFeedback({ tone: 'warn', message: t('uninstallRestartRequired') })
            }
            setUninstallConfirm(null)
            refresh()
            setTimeout(refresh, 1200)
          } catch (error) {
            if (error?.name === 'AbortError') {
              if (timedOut) setActionFeedback({ tone: 'error', message: t('uninstallTimeout') })
            } else {
              setActionFeedback({ tone: 'error', message: error?.message || String(error) })
            }
          } finally {
            clearTimeout(timeout)
            setUninstalling(previous => {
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
          const retired = tool.current === false
          const errors = tool.errors ?? 0
          const flags = []
          if (tool.highErrors === true) flags.push(`${t('recentShort')} ${Math.round((tool.recentErrorRate ?? 0) * 100)}%`)
          if (tool.slow === true) flags.push(`${t('slowShort')} ${formatDuration(tool.maxMs ?? 0)}`)
          const description = `${tool.name}${retired ? ` (${t('retiredTool')})` : ''} · ${t('calls')} ${tool.calls} · ${t('errors')} ${errors}${flags.length > 0 ? ` · ${flags.join(' · ')}` : ''} · ${t('lastUsed')} ${lastUsed}`
          return h('span', {
            key: tool.name,
            className: `pum-tool${tone}`,
            title: description,
            'aria-label': description,
          },
          h('span', { className: 'pum-tool-name', key: 'name' }, tool.name),
          retired ? h('span', { className: 'pum-tool-retired', key: 'retired' }, t('retiredTool')) : null,
          h('span', { key: 'calls' }, `${t('calls')} ${tool.calls}`),
          errors > 0 ? h('span', { key: 'errors' }, `${t('errors')} ${errors}`) : null,
          tool.highErrors === true ? h('span', { key: 'high' }, `${t('recentShort')} ${Math.round((tool.recentErrorRate ?? 0) * 100)}%`) : null,
          tool.slow === true ? h('span', { key: 'slow' }, `${t('slowShort')} ${formatDuration(tool.maxMs ?? 0)}`) : null,
          h('span', { key: 'last' }, `${t('lastUsed')} ${lastUsed}`),
          )
        }

        function suggestionFor(plugin) {
          if (plugin.status === 'failed') {
            const incompatible = plugin.errorCode === 'incompatible-version'
              || (Array.isArray(plugin.diagnostics) ? plugin.diagnostics : [])
                .some(diagnostic => String(diagnostic).includes('incompatible-version'))
            return t(incompatible ? 'hintIncompatible' : 'hintLoadFailed')
          }
          if (plugin.suspicious === true) return t('hintToolHealth')
          if (plugin.verdict === 'unused') return t('hintUnused')
          if (plugin.verdict === 'unknown') return t('hintUnknown')
          return null
        }

        function describeIssue(issue) {
          switch (issue.kind) {
            case 'incompatible': {
              const entries = Array.isArray(issue.entries) ? issue.entries : []
              if (entries.length === 0) return t('issueIncompatible')
              return entries.map(entry => {
                const requirements = Object.entries(entry.requirements ?? {})
                  .map(([key, value]) => `${key} ${value}`)
                  .join('; ')
                const version = entry.version ? ` ${entry.version}` : ''
                return `${t('issueIncompatible')} · ${t('issuePlugin')} ${entry.name ?? '—'}${version} · ${t('issueRequires')} ${requirements || '—'} · ${t('issueCurrent')} DSH ${entry.runtimeVersion ?? '—'}`
              }).join(' ')
            }
            case 'bundle_error':
              return `${t('issueBundleError')} · ${issue.code ?? 'error'}${issue.message ? ` · ${issue.message}` : ''}`
            case 'row_failed':
              return `${t('issueRowFailed')} · ${issue.moduleName ?? '—'}${issue.diagnostic ? ` · ${issue.diagnostic}` : ''}`
            case 'tool_high_errors': {
              const percent = Math.round((issue.recentErrorRate ?? 0) * 100)
              return `${t('issueHighErrors')} · ${t('issueTool')} ${issue.tool} · ${t('issueRecentErrors')} ${issue.recentErrors}/${issue.recentCalls} (${percent}%) · ${t('issueThreshold')} ${issue.threshold}%`
            }
            case 'tool_slow':
              return `${t('issueSlow')} · ${t('issueTool')} ${issue.tool} · ${t('issueSlowest')} ${formatDuration(issue.maxMs)} · ${t('issueThreshold')} ${formatDuration(issue.threshold)}`
            default:
              return String(issue.message ?? issue.kind ?? '')
          }
        }

        function pluginIssueReport(plugin) {
          const chinese = String(locale ?? '').toLowerCase().startsWith('zh')
          const title = plugin.title || plugin.name
          const version = plugin.version ? ` v${plugin.version}` : ''
          const issueLines = (Array.isArray(plugin.issues) ? plugin.issues : [])
            .map(issue => `- ${describeIssue(issue)} [${issue.kind ?? 'issue'}]`)
          const diagnosticLines = (Array.isArray(plugin.diagnostics) ? plugin.diagnostics : [])
            .map(diagnostic => `- ${String(diagnostic)}`)
          const rowLines = (Array.isArray(plugin.rows) ? plugin.rows : []).map(row =>
            `- ${row.moduleName ?? '—'}: ${row.fiberPhase ?? '—'}${row.enabled === false ? ' (disabled)' : ''}${row.diagnostic ? ` · ${row.diagnostic}` : ''}`)
          const tools = Array.isArray(plugin.tools) ? plugin.tools : []
          const toolLines = tools.slice(0, 20).map(tool =>
            `- ${tool.name}: calls=${tool.calls ?? 0}, errors=${tool.errors ?? 0}, recentCalls=${tool.recentCalls ?? 0}, recentErrorRate=${Math.round((tool.recentErrorRate ?? 0) * 100)}%, maxMs=${tool.maxMs ?? 0}${tool.current === false ? ', current=false' : ''}`)
          if (tools.length > 20) toolLines.push(`- ... ${tools.length - 20} more tools`)
          const lastUsed = Number.isFinite(plugin.lastUsedAt) ? new Date(plugin.lastUsedAt).toISOString() : 'never'
          const metrics = `calls=${plugin.calls ?? 0}, errors=${plugin.errors ?? 0}, recentCalls=${plugin.recentCalls ?? 0}, recentErrorRate=${Math.round((plugin.recentErrorRate ?? 0) * 100)}%, avgMs=${Math.round(plugin.avgMs ?? 0)}, maxMs=${plugin.maxMs ?? 0}, lastUsedAt=${lastUsed}`
          const suggestion = suggestionFor(plugin)
          const status = `${plugin.status ?? 'unknown'}${plugin.errorCode ? ` (${plugin.errorCode})` : ''} · ${plugin.verdict ?? 'unknown'} · ${plugin.enabled === true ? 'yes' : 'no'}`
          const lines = chinese
            ? [
              '我在 DSH 里遇到插件异常，请根据下面的监控信息帮我定位原因，并给出可执行的修复方案。',
              '',
              `插件：${title} (${plugin.name})${version}`,
              `状态/判定/已启用：${status}`,
              '异常原因：',
              ...(issueLines.length > 0 ? issueLines : ['- 无结构化 issue']),
              '诊断：',
              ...(diagnosticLines.length > 0 ? diagnosticLines : ['- 无额外诊断']),
              `指标：${metrics}`,
              '工具：',
              ...(toolLines.length > 0 ? toolLines : ['- 无工具']),
              '插件行：',
              ...(rowLines.length > 0 ? rowLines : ['- 无插件行']),
              `修复建议：${suggestion ?? '无'}`,
              '',
              '请先判断这是版本不兼容、插件包错误、插件行加载失败，还是工具错误率/延迟问题；给出最小修复步骤，并说明是否需要更新、停用或修改配置。停用或卸载前说明影响，不要清除统计数据。',
            ]
            : [
              'I am seeing a plugin anomaly in DSH. Use the monitoring details below to identify the cause and give me a concrete fix.',
              '',
              `Plugin: ${title} (${plugin.name})${version}`,
              `Status/verdict/enabled: ${status}`,
              'What is wrong:',
              ...(issueLines.length > 0 ? issueLines : ['- No structured issue']),
              'Diagnostics:',
              ...(diagnosticLines.length > 0 ? diagnosticLines : ['- No extra diagnostics']),
              `Metrics: ${metrics}`,
              'Tools:',
              ...(toolLines.length > 0 ? toolLines : ['- No tools']),
              'Plugin rows:',
              ...(rowLines.length > 0 ? rowLines : ['- No plugin rows']),
              `Suggested next step: ${suggestion ?? 'none'}`,
              '',
              'First decide whether this is a version incompatibility, a bundle error, a plugin-row load failure, or a tool error-rate/latency issue. Give the smallest safe fix and say whether an update, disable, or config change is needed. Explain the impact before disabling or uninstalling; do not clear statistics.',
            ]
          return lines.join('\n')
        }

        async function copyPluginIssue(plugin) {
          setActionFeedback(null)
          try {
            await copyTextToClipboard(pluginIssueReport(plugin))
            setPluginCopiedName(plugin.name)
          } catch (error) {
            setActionFeedback({ tone: 'error', message: `${t('llmCopyFailed')}: ${error?.message || String(error)}` })
          }
        }

        function pluginCard(plugin) {
          const rows = Array.isArray(plugin.rows) ? plugin.rows : []
          const tools = Array.isArray(plugin.tools) ? plugin.tools : []
          const issues = Array.isArray(plugin.issues) ? plugin.issues : []
          const pluginId = pluginAnchorId(plugin.name)
          const calls = plugin.calls ?? 0
          const ignored = plugin.ignored === true
          const canUninstall = plugin.removable === true && plugin.name !== '@local/plugin-usage-monitor'
          const uninstallBusy = uninstalling.has(plugin.name)
          const confirmingUninstall = uninstallConfirm === plugin.name
          const showIssues = issues.length > 0 && !ignored
          const suggestion = ignored ? null : suggestionFor(plugin)
          const badRecent = (plugin.recentCalls ?? 0) >= alertConfig.minCalls
            && (plugin.recentErrorRate ?? 0) * 100 > alertConfig.errorRatePercent
          const status = plugin.status ?? 'unknown'
          const statusKey = `status${status[0]?.toUpperCase() ?? ''}${status.slice(1)}`
          const badges = []
          badges.push(badge(t(statusKey), statusTone(status)))
          if (plugin.verdict === 'used') badges.push(badge(t('verdictUsed'), 'accent'))
          else if (plugin.verdict === 'unused') badges.push(badge(t('verdictUnused'), 'warn'))
          else if (plugin.verdict === 'unknown') badges.push(badge(t('verdictUnknown'), 'warn'))
          else if (plugin.verdict === 'no_tools') badges.push(badge(t('verdictNoTools'), 'muted'))
          if (plugin.suspicious === true && !ignored) badges.push(badge(t('suspicious'), 'error'))
          if (ignored) badges.push(badge(t('ignored'), 'muted'))

          return h('article', { className: 'pum-card', id: pluginId, key: plugin.name },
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
            plugin.description ? h('p', { className: 'pum-desc', title: plugin.description }, plugin.description) : null,
            showIssues ? h('div', { className: 'pum-issues', role: 'group', 'aria-label': t('issueTitle') },
              h('div', { className: 'pum-issues-title' }, t('issueTitle')),
              h('ul', null, issues.map((issue, index) =>
                h('li', { key: `${issue.kind ?? 'issue'}-${index}` }, describeIssue(issue)),
              )),
            ) : null,
            h('div', { className: 'pum-metrics' },
              metric(t('lastUsed'), plugin.lastUsedAt ? formatTime(plugin.lastUsedAt, locale) : t('never'), false),
              metric(t('calls'), String(calls), false),
              metric(t('errors'), String(plugin.errors ?? 0), (plugin.errors ?? 0) > 0),
              metric(t('recentErrorRate'), (plugin.recentCalls ?? 0) > 0 ? `${Math.round((plugin.recentErrorRate ?? 0) * 100)}%` : '—', badRecent),
              metric(t('avgLatency'), calls > 0 ? formatDuration(plugin.avgMs ?? 0) : '—', false),
              metric(t('maxLatency'), calls > 0 ? formatDuration(plugin.maxMs ?? 0) : '—', calls > 0 && (plugin.maxMs ?? 0) > alertConfig.slowMs),
            ),
            tools.length > 0
              ? h(ToolsPanel, {
                label: t('tools'),
                tools,
                renderChip: toolChip,
                idPrefix: pluginId,
                t,
              })
              : h('div', { className: 'pum-tools-block' },
                h('div', { className: 'pum-muted' }, t('tools')),
                h('div', { className: 'pum-muted' }, plugin.verdict === 'unknown' ? t('unknownToolsHint') : t('noTools')),
              ),
            rows.length > 0 ? h('details', { className: 'pum-rows' },
              h('summary', null, `${t('rows')} (${rows.length})`),
              h('ul', null, rows.map((row, index) => h('li', { className: 'pum-row', key: `${row.rowId ?? row.moduleName ?? index}-${index}` },
                h('span', { className: 'pum-row-name' }, row.moduleName),
                h('span', null, phaseLabel(row, t)),
                row.diagnostic ? h('span', null, `· ${row.diagnostic}`) : null,
              ))),
            ) : null,
            h('div', { className: 'pum-card-actions' },
              suggestion !== null ? h('div', { className: 'pum-hint' }, suggestion) : null,
              h('div', { className: 'pum-card-buttons' },
                showIssues ? h('button', {
                  type: 'button',
                  className: 'pum-btn',
                  onClick: () => { void copyPluginIssue(plugin) },
                }, pluginCopiedName === plugin.name ? t('llmCopiedShort') : t('pluginCopyIssueAction')) : null,
                (plugin.suspicious === true || ignored) ? h('button', {
                  type: 'button',
                  className: 'pum-btn',
                  disabled: ignoring.has(plugin.name),
                  'aria-busy': ignoring.has(plugin.name),
                  title: ignored ? undefined : t('ignoreHint'),
                  onClick: () => { void toggleIgnore(plugin) },
                }, ignored ? t('unignore') : t('ignore')) : null,
                openPackage !== null ? h('button', {
                  type: 'button',
                  className: 'pum-btn',
                  onClick: () => openPackage(plugin.name),
                }, t('openPluginPage')) : null,
                h('button', {
                  type: 'button',
                  className: 'pum-btn',
                  disabled: toggling.has(plugin.name),
                  'aria-busy': toggling.has(plugin.name),
                  onClick: () => { void toggleBundle(plugin) },
                }, toggling.has(plugin.name) ? t('toggling') : (plugin.enabled === true ? t('disablePlugin') : t('enablePlugin'))),
                canUninstall
                  ? (confirmingUninstall
                    ? [
                      h('button', {
                        type: 'button',
                        key: 'confirm',
                        className: 'pum-btn',
                        disabled: uninstallBusy,
                        'aria-busy': uninstallBusy,
                        title: t('uninstallHint'),
                        onClick: () => { void uninstallPlugin(plugin) },
                      }, uninstallBusy ? t('uninstalling') : t('confirmUninstall')),
                      h('button', {
                        type: 'button',
                        key: 'cancel',
                        className: 'pum-btn',
                        disabled: uninstallBusy,
                        onClick: () => setUninstallConfirm(null),
                      }, t('llmCancel')),
                    ]
                    : h('button', {
                      type: 'button',
                      key: 'uninstall',
                      className: 'pum-btn',
                      title: t('uninstallHint'),
                      onClick: () => setUninstallConfirm(plugin.name),
                    }, t('uninstall')))
                  : null,
              ),
            ),
          )
        }

        function renderLlmSection() {
          const llm = data?.llm
          if (llm === undefined) return null
          const llmAlerts = Array.isArray(llm.alerts) ? llm.alerts : []
          const sessions = Array.isArray(llm.sessions) ? llm.sessions : []
          const pauses = Array.isArray(llm.pauses) ? llm.pauses : []
          const candidates = Array.isArray(llm.candidates) ? llm.candidates : []
          const leaderboard = Array.isArray(llm.leaderboard)
            ? llm.leaderboard
            : [...sessions]
              .filter(session => (session.totalTokens ?? 0) > 0)
              .sort((a, b) =>
                (b.totalTokens ?? 0) - (a.totalTokens ?? 0)
                || (b.attempts ?? 0) - (a.attempts ?? 0))
              .slice(0, 10)
          const autoPause = llm.preferences?.autoPause === true
          const windowStats = llm.window ?? { calls: 0, tokens: 0 }
          const activeSessions = sessions.filter(session => session.running === true && session.paused !== true).length
          const unavailable = llm.available !== true || llm.enabled !== true
          const notifyLabel = notificationPermission === 'granted'
            ? t('llmNotifyTest')
            : notificationPermission === 'denied'
              ? t('llmNotifyDenied')
              : notificationPermission === 'unsupported'
                ? t('llmNotifyUnsupported')
                : t('llmNotifyEnable')
          const notifyDisabled = notificationPermission === 'denied' || notificationPermission === 'unsupported'

          async function postMonitorJson(path, body) {
            const controller = new AbortController()
            let timedOut = false
            const timer = setTimeout(() => {
              timedOut = true
              controller.abort()
            }, 15000)
            try {
              const response = await fetch(new URL(path, document.baseURI).toString(), {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(body),
                signal: controller.signal,
              })
              let parsed = null
              try {
                parsed = await response.json()
              } catch {
                // The status code is enough when the body is not JSON.
              }
              if (!response.ok) {
                if (response.status === 401 || response.status === 403) throw new Error(t('llmAuthDenied'))
                const detail = typeof parsed?.error === 'string' ? ` · ${parsed.error}` : ''
                throw new Error(`HTTP ${response.status}${detail}`)
              }
              return parsed
            } catch (error) {
              if (error?.name === 'AbortError' && timedOut) throw new Error(t('llmRequestTimeout'))
              throw error
            } finally {
              clearTimeout(timer)
            }
          }

          async function enableDesktopNotifications() {
            if (readNotificationPermission() === 'unsupported') {
              setActionFeedback({ tone: 'error', message: t('llmNotifyUnsupported') })
              return
            }
            let permission = window.Notification.permission
            if (permission === 'default') {
              try {
                permission = await window.Notification.requestPermission()
              } catch {
                permission = 'denied'
              }
            }
            const normalized = permission === 'granted' || permission === 'denied' ? permission : 'default'
            setNotificationPermission(normalized)
            if (normalized === 'denied') {
              setActionFeedback({ tone: 'warn', message: t('llmNotifyDenied') })
              return
            }
            if (normalized !== 'granted') return
            setActionFeedback(null)
            if (!showDesktopNotification(t('llmNotifyTestTitle'), t('llmNotifyTestBody'))) {
              const current = readNotificationPermission()
              setNotificationPermission(current)
              setActionFeedback({
                tone: 'error',
                message: current === 'denied' ? t('llmNotifyDenied') : t('llmNotifyUnsupported'),
              })
            }
          }

          async function toggleAutoPause(nextEnabled) {
            setLlmSettingsBusy(true)
            setActionFeedback(null)
            try {
              await postMonitorJson('__plugin-usage/llm/settings', { autoPause: nextEnabled })
              refresh()
            } catch (error) {
              setActionFeedback({ tone: 'error', message: `${t('llmAutoPauseFailed')}: ${error?.message || String(error)}` })
            } finally {
              setLlmSettingsBusy(false)
            }
          }

          async function resumePaused(sessionId) {
            setLlmResuming(previous => {
              const next = new Set(previous)
              next.add(sessionId)
              return next
            })
            setActionFeedback(null)
            try {
              await postMonitorJson('__plugin-usage/llm/resume', { sessionId })
              refresh()
            } catch (error) {
              setActionFeedback({ tone: 'error', message: `${t('llmResumeFailed')}: ${error?.message || String(error)}` })
            } finally {
              setLlmResuming(previous => {
                const next = new Set(previous)
                next.delete(sessionId)
                return next
              })
            }
          }

          async function copyAlertIssue(alert) {
            setActionFeedback(null)
            try {
              const text = llmIssueReport(alert, t, { locale, thresholds: llm.thresholds, candidates })
              await copyTextToClipboard(text)
              setLlmCopiedId(alert.id)
            } catch (error) {
              setActionFeedback({ tone: 'error', message: `${t('llmCopyFailed')}: ${error?.message || String(error)}` })
            }
          }

          const header = h('div', { className: 'pum-section-head' },
            h('h3', { className: 'pum-section-title' }, t('llmTitle')),
            h('span', { className: 'pum-section-hint' }, t('llmHint')),
          )
          if (unavailable) {
            return h('section', { className: 'pum-section pum-llm-section' },
              header,
              h('div', { className: 'pum-muted' }, llm.enabled === false ? t('llmDisabled') : t('llmUnavailable')),
            )
          }

          const content = [
            h('div', { className: 'pum-llm-controls', key: 'controls' },
              h('button', {
                type: 'button',
                className: 'pum-btn',
                disabled: notifyDisabled,
                onClick: () => { void enableDesktopNotifications() },
              }, notifyLabel),
              h('button', {
                type: 'button',
                role: 'switch',
                'aria-checked': autoPause,
                className: `pum-switch${autoPause ? ' is-on' : ''}`,
                disabled: llmSettingsBusy,
                onClick: () => { void toggleAutoPause(!autoPause) },
              },
                h('span', { className: 'pum-switch-track' }, h('span', { className: 'pum-switch-thumb' })),
                h('span', null, t('llmAutoPause')),
              ),
            ),
            h('div', { className: 'pum-muted pum-llm-hint', key: 'notify-hint' }, t('llmNotifyHint')),
            h('div', { className: 'pum-muted pum-llm-hint', key: 'autopause-hint' }, t('llmAutoPauseHint')),
            h('div', { className: 'pum-metrics', key: 'metrics' },
              metric(t('llmWindowCalls'), String(windowStats.calls ?? 0), false),
              metric(t('llmWindowTokens'), String(windowStats.tokens ?? 0), false),
              metric(t('llmActiveSessions'), String(activeSessions), false),
              metric(t('llmAlerts'), String(llmAlerts.length), llmAlerts.length > 0),
              metric(t('llmPausedCount'), String(pauses.length), pauses.length > 0),
            ),
          ]
          if (pauses.length > 0) {
            content.push(h('div', { className: 'pum-llm-pauses', key: 'pauses' }, pauses.map((pause, index) => h('div', {
              className: 'pum-llm-pause',
              key: `${pause.sessionId}-${index}`,
            },
              h('span', null, `${pause.sessionLabel ?? pause.sessionId} · ${llmReasonsText(pause.reasons, t)}`),
              h('button', {
                type: 'button',
                className: 'pum-btn',
                disabled: llmResuming.has(pause.sessionId),
                'aria-busy': llmResuming.has(pause.sessionId),
                onClick: () => { void resumePaused(pause.sessionId) },
              }, llmResuming.has(pause.sessionId) ? t('llmResuming') : t('llmResume')),
            ))))
          }
          if (llmAlerts.length === 0) {
            content.push(h('div', { className: 'pum-muted', key: 'no-alerts' },
              sessions.length === 0 ? t('llmEmpty') : t('llmNoAlerts')))
          } else {
            content.push(h('details', { className: 'pum-rows', key: 'candidates' },
              h('summary', null, `${t('llmCandidatesTitle')} (${candidates.length})`),
              h('div', { className: 'pum-muted' }, t('llmCandidatesHint')),
              candidates.length === 0
                ? h('div', { className: 'pum-muted' }, t('llmCandidatesEmpty'))
                : h('ul', { className: 'pum-llm-candidate-list' }, candidates.map(candidate => {
                  const busy = toggling.has(candidate.name)
                  const confirming = llmConfirmDisable === candidate.name
                  return h('li', { className: 'pum-llm-candidate', key: candidate.name },
                    h('div', { className: 'pum-llm-candidate-main' },
                      h('span', { className: 'pum-llm-candidate-title' }, candidate.title ?? candidate.name),
                      h('span', { className: 'pum-llm-candidate-name' }, candidate.name),
                    ),
                    h('div', { className: 'pum-llm-candidate-actions' },
                      openPackage !== null ? h('button', {
                        type: 'button',
                        className: 'pum-btn',
                        onClick: () => openPackage(candidate.name),
                      }, t('openPluginPage')) : null,
                      h('button', {
                        type: 'button',
                        className: 'pum-btn',
                        disabled: busy || candidate.enabled !== true,
                        'aria-busy': busy,
                        onClick: () => setLlmConfirmDisable(candidate.name),
                      }, busy ? t('toggling') : t('disablePlugin')),
                    ),
                    confirming ? h('div', { className: 'pum-llm-candidate-confirm' },
                      h('span', null, t('llmDisableConfirm')),
                      h('div', { className: 'pum-llm-candidate-actions' },
                        h('button', {
                          type: 'button',
                          className: 'pum-btn',
                          disabled: busy,
                          onClick: () => {
                            setLlmConfirmDisable(null)
                            void toggleBundle({ name: candidate.name, title: candidate.title, enabled: true })
                          },
                        }, busy ? t('toggling') : t('llmConfirmDisable')),
                        h('button', {
                          type: 'button',
                          className: 'pum-btn',
                          disabled: busy,
                          onClick: () => setLlmConfirmDisable(null),
                        }, t('llmCancel')),
                      ),
                    ) : null,
                  )
                })),
            ))
            content.push(h('div', { className: 'pum-muted pum-llm-hint', key: 'copy-hint' }, t('llmCopyHint')))
            content.push(h('ul', { className: 'pum-llm-alerts', key: 'alerts' }, llmAlerts.map(alert => {
              return h('li', {
                className: 'pum-llm-alert',
                key: alert.id,
              },
                h('span', { className: 'pum-llm-alert-time' }, formatTime(alert.createdAt, locale)),
                h('span', { className: 'pum-llm-alert-session' }, alert.sessionLabel ?? alert.sessionId ?? '—'),
                h('span', { className: 'pum-llm-alert-reason' }, llmReasonsText(alert.reasons, t)),
                h('span', { className: 'pum-llm-alert-meta' }, llmAlertMeta(alert, t, locale)),
                h('div', { className: 'pum-llm-alert-detail' },
                  h('span', { className: 'pum-llm-alert-label' }, t('llmCauseLabel')),
                  h('span', null, llmAlertCause(alert, t)),
                ),
                h('div', { className: 'pum-llm-alert-detail' },
                  h('span', { className: 'pum-llm-alert-label' }, t('llmOriginLabel')),
                  h('span', null, llmAlertOrigin(alert, t)),
                ),
                h('div', { className: 'pum-llm-alert-detail' },
                  h('span', { className: 'pum-llm-alert-label' }, t('llmFixLabel')),
                  h('span', null, llmAlertFix(alert, t)),
                ),
                h('button', {
                  type: 'button',
                  className: 'pum-btn pum-llm-alert-action',
                  onClick: () => { void copyAlertIssue(alert) },
                }, llmCopiedId === alert.id ? t('llmCopiedShort') : t('llmCopyIssueAction')),
              )
            })))
          }
          content.push(h('div', { className: 'pum-llm-leaderboard', key: 'leaderboard' },
            h('div', { className: 'pum-llm-leaderboard-head' },
              h('h4', { className: 'pum-llm-leaderboard-title' }, t('llmLeaderboardTitle')),
              h('span', { className: 'pum-muted' }, t('llmLeaderboardHint')),
            ),
            leaderboard.length === 0
              ? h('div', { className: 'pum-muted' }, t('llmLeaderboardEmpty'))
              : h('ol', { className: 'pum-llm-leaderboard-list' }, leaderboard.map((entry, index) => h('li', {
                className: 'pum-llm-leaderboard-row',
                key: entry.sessionId,
              },
                h('span', { className: 'pum-llm-leaderboard-rank' }, String(index + 1)),
                h('span', { className: 'pum-llm-leaderboard-session' }, entry.sessionLabel ?? entry.sessionId),
                h('span', { className: 'pum-llm-leaderboard-metric' }, `${formatNumber(entry.totalTokens, locale)} ${t('llmTotalTokensWord')} · ${entry.attempts ?? 0} ${t('llmCallsWord')}`),
              ))),
          ))
          if (sessions.length > 0) {
            content.push(h('details', { className: 'pum-rows', key: 'sessions' },
              h('summary', null, `${t('llmSessions')} (${sessions.length})`),
              h('ul', null, sessions.map(session => h('li', {
                className: 'pum-row',
                key: session.sessionId,
              },
                h('span', { className: 'pum-row-name' }, session.sessionLabel ?? session.sessionId),
                h('span', null, `${session.attempts ?? 0} ${t('llmCallsWord')} · ${session.totalTokens ?? 0} ${t('llmTotalTokensWord')}`),
                h('span', null, `· ${session.paused ? t('llmPaused') : session.running ? t('llmRunning') : t('llmIdle')}`),
              ))),
            ))
          }
          content.push(h('div', { className: 'pum-muted pum-llm-hint', key: 'thresholds' }, t('llmThresholdHint')))
          return h('section', { className: 'pum-section pum-llm-section' }, header, ...content)
        }

        function renderUsageLeaderboard() {
          const board = Array.isArray(data?.usageLeaderboard) ? data.usageLeaderboard : []
          return h('section', { className: 'pum-section pum-usage-leaderboard-section' },
            h('div', { className: 'pum-section-head' },
              h('h3', { className: 'pum-section-title' }, t('usageLeaderboardTitle')),
              h('span', { className: 'pum-section-hint' }, t('usageLeaderboardHint')),
            ),
            board.length === 0
              ? h('div', { className: 'pum-muted' }, t('usageLeaderboardEmpty'))
              : h('ol', { className: 'pum-usage-leaderboard-list' }, board.map((entry, index) => h('li', {
                className: 'pum-usage-leaderboard-row',
                key: entry.name,
              },
                h('span', { className: 'pum-usage-leaderboard-rank' }, String(index + 1)),
                h('span', { className: 'pum-usage-leaderboard-main' },
                  h('span', { className: 'pum-usage-leaderboard-title' }, entry.title ?? entry.name),
                  h('span', { className: 'pum-usage-leaderboard-name' }, entry.name),
                ),
                h('span', { className: 'pum-usage-leaderboard-count' }, `${formatNumber(entry.calls ?? 0, locale)} ${t('usageLeaderboardTimes')}`),
              ))),
          )
        }

        function renderFeatureOverlapSection() {
          if (featureOverlaps.length === 0) return null
          const labels = {
            'remote-access': 'overlapRemoteAccess',
            'agent-teams': 'overlapAgentTeams',
            'desktop-automation': 'overlapDesktopAutomation',
            'vision': 'overlapVision',
            'image-generation': 'overlapImageGeneration',
            'plugin-market': 'overlapPluginMarket',
          }
          return h('section', { className: 'pum-section pum-overlap-section', id: 'pum-feature-overlaps' },
            h('div', { className: 'pum-section-head' },
              h('h3', { className: 'pum-section-title' }, t('overlapTitle')),
              h('span', { className: 'pum-section-hint' }, t('overlapHint')),
            ),
            h('ul', { className: 'pum-overlap-list' }, featureOverlaps.map(group => h('li', {
              className: 'pum-overlap-row',
              key: group.id,
            },
              h('span', { className: 'pum-overlap-label' }, labels[group.id] ? t(labels[group.id]) : group.id),
              h('span', { className: 'pum-overlap-members' }, (Array.isArray(group.plugins) ? group.plugins : [])
                .map((plugin, index) => h('span', { key: plugin.name },
                  index > 0 ? ' · ' : null,
                  h('button', {
                    type: 'button',
                    className: 'pum-overlap-member',
                    title: plugin.name,
                    onClick: () => jumpToPlugin(plugin),
                  }, plugin.title || plugin.name),
                ))),
            ))),
          )
        }

        const header = h('div', { className: 'pum-toolbar' },
          h('div', { className: 'pum-heading' },
            h('h2', { className: 'pum-title' }, t('title')),
            data ? h('div', { className: 'pum-sub' },
              `${t('since')} ${formatTime(data.startedAt, locale)} · ${t('updated')} ${formatTime(data.generatedAt, locale)}`,
            ) : null,
          ),
          h('button', { type: 'button', className: 'pum-btn', onClick: refresh }, t('refresh')),
        )

        const style = h('style', { key: 'style' }, CSS)

        if (data === null) {
          return h('div', { className: 'pum-root', 'data-plugin-usage-tab': 'true' },
            style,
            header,
            overview.status === 'error'
              ? h('div', { className: 'pum-error-card', role: 'alert' },
                h('strong', null, t('loadError')),
                h('span', null, loadErrorText),
                h('div', null, h('button', { type: 'button', className: 'pum-btn', onClick: refresh }, t('retry'))),
              )
              : h('div', { className: 'pum-loading', role: 'status' }, t('loading')),
          )
        }

        const stats = [
          { key: 'enabled', label: t('summaryEnabled'), value: `${summary.enabled ?? 0} / ${summary.bundles ?? 0}`, tone: '', scrollTo: 'pum-plugin-cards' },
          { key: 'unused', label: t('summaryUnused'), value: String(summary.unused ?? 0), tone: (summary.unused ?? 0) > 0 ? ' pum-stat-warn' : '', filter: 'unused', scrollTo: 'pum-plugin-cards' },
          { key: 'suspicious', label: t('summarySuspicious'), value: String(summary.suspicious ?? 0), tone: (summary.suspicious ?? 0) > 0 ? ' pum-stat-error' : '', filter: 'suspicious', scrollTo: 'pum-plugin-cards' },
          { key: 'overlaps', label: t('summaryOverlaps'), value: String(featureOverlaps.length), tone: featureOverlaps.length > 0 ? ' pum-stat-warn' : '', scrollTo: featureOverlaps.length > 0 ? 'pum-feature-overlaps' : undefined },
          { key: 'noTools', label: t('summaryNoTools'), value: String(summary.noTools ?? 0), tone: '', filter: 'no_tools', scrollTo: 'pum-plugin-cards' },
          { key: 'unknown', label: t('summaryUnknown'), value: String(summary.unknown ?? 0), tone: (summary.unknown ?? 0) > 0 ? ' pum-stat-warn' : '', filter: 'unknown', scrollTo: 'pum-plugin-cards' },
          { key: 'brakes', label: t('summaryBrakes'), value: String(brakes.length), tone: brakes.length > 0 ? ' pum-stat-warn' : '', scrollTo: 'pum-brakes' },
        ]

        const filters = [
          ['all', t('filterAll')],
          ['unused', t('filterUnused')],
          ['suspicious', t('filterSuspicious')],
          ['no_tools', t('filterNoTools')],
          ['unknown', t('filterUnknown')],
        ]
        const suspiciousNote = [
          t('noteSuspiciousA'), String(alertConfig.minCalls), t('noteSuspiciousB'),
          String(alertConfig.errorRatePercent), t('noteSuspiciousC'), formatDuration(alertConfig.slowMs), t('noteSuspiciousD'),
        ].join('')
        const brakePolicyNote = autoBrakeConfig.enabled
          ? [
            t('noteBrakePolicyA'), String(autoBrakeConfig.consecutiveErrors), t('noteBrakePolicyB'),
            String(autoBrakeConfig.identicalRepeats), t('noteBrakePolicyC'), formatDuration(autoBrakeConfig.cooldownMs), t('noteBrakePolicyD'),
          ].join('')
          : t('noteBrakeOff')

        return h('div', { className: 'pum-root', 'data-plugin-usage-tab': 'true' },
          style,
          header,
          overview.status === 'error' ? h('div', { className: 'pum-banner pum-banner-error', role: 'alert' },
            h('span', null, `${t('loadError')}: ${loadErrorText}`),
            h('button', { type: 'button', className: 'pum-btn', onClick: refresh }, t('retry')),
          ) : null,
          data.stateWarning ? h('div', { className: 'pum-banner pum-banner-warn', role: 'status' }, `${t('hostNotice')}: ${data.stateWarning}`) : null,
          actionFeedback ? h('div', {
            className: `pum-banner ${actionFeedback.tone === 'error' ? 'pum-banner-error' : 'pum-banner-warn'}`,
            role: actionFeedback.tone === 'error' ? 'alert' : 'status',
          }, actionFeedback.message) : null,
          h('div', { className: 'pum-summary' }, stats.map(stat => {
            const inner = [
              h('div', { className: 'pum-stat-value', key: 'value' }, stat.value),
              h('div', { className: 'pum-stat-label', key: 'label' }, stat.label),
            ]
            return stat.filter !== undefined || stat.scrollTo !== undefined
              ? h('button', {
                type: 'button',
                key: stat.key,
                className: `pum-stat pum-stat-action${stat.tone}`,
                'aria-label': `${stat.label}: ${stat.value}`,
                onClick: () => {
                  if (stat.filter !== undefined) setFilter(stat.filter)
                  if (stat.scrollTo !== undefined) setTimeout(() => scrollToId(stat.scrollTo), 0)
                },
              }, inner)
              : h('div', { className: `pum-stat${stat.tone}`, key: stat.key }, inner)
          })),
          renderLlmSection(),
          renderFeatureOverlapSection(),
          renderUsageLeaderboard(),
          plugins.length > 0 ? h('div', { className: 'pum-filters', role: 'group', 'aria-label': t('filtersLabel') }, filters.map(([value, label]) => h('button', {
            type: 'button',
            key: value,
            className: 'pum-filter',
            'aria-pressed': filter === value,
            onClick: () => setFilter(value),
          }, label))) : null,
          h('section', { className: 'pum-section', id: 'pum-brakes' },
            h('div', { className: 'pum-section-head' }, h('h3', { className: 'pum-section-title' }, t('brakesTitle'))),
            resumeError ? h('div', { className: 'pum-banner pum-banner-error', role: 'alert' }, resumeError.message) : null,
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
                  'aria-busy': busy,
                  onClick: () => { void resumeBrake(brake) },
                }, busy ? t('resuming') : t('resume')),
              )
            })) : h('div', { className: 'pum-muted' }, t('noBrakes')),
          ),
          plugins.length === 0
            ? h('div', { className: 'pum-empty', id: 'pum-plugin-cards' }, t('emptyPlugins'))
            : filteredPlugins.length === 0
              ? h('div', { className: 'pum-empty', id: 'pum-plugin-cards' },
                t('emptyFilter'),
                filter !== 'all' ? h('div', null, h('button', {
                  type: 'button', className: 'pum-btn', onClick: () => setFilter('all'),
                }, t('clearFilter'))) : null,
              )
              : h('div', { className: 'pum-cards', id: 'pum-plugin-cards' }, filteredPlugins.map(pluginCard)),
          h('section', { className: 'pum-section' },
            h('div', { className: 'pum-section-head' },
              h('h3', { className: 'pum-section-title' }, t('unattributedTitle')),
              h('span', { className: 'pum-section-hint' }, t('unattributedHint')),
              unattributedTools.length > 0 ? h('button', {
                type: 'button',
                className: 'pum-toggle',
                'aria-expanded': showUnattributed,
                'aria-controls': 'pum-unattributed-tools',
                onClick: () => setShowUnattributed(value => !value),
              }, showUnattributed ? t('collapseTools') : `${t('expandTools')} (${unattributedTools.length})`) : null,
            ),
            unattributedTools.length > 0
              ? h('div', { id: 'pum-unattributed-tools', className: `pum-collapse${showUnattributed ? ' is-open' : ''}`, 'aria-hidden': !showUnattributed },
                h('div', { className: 'pum-collapse-inner' },
                  h('div', { className: 'pum-tool-scroll' }, h('div', { className: 'pum-tools' }, unattributedTools.map(toolChip))),
                ),
              )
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
              h('li', null, suspiciousNote),
              h('li', null, brakePolicyNote),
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
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'plugin-usage-llm-alerts',
        order: 80,
        locale: NS,
      }, LlmOverlay))
    }

    return {
      inject: ['slots', 'locale'],
      apply,
    }
  },
})
