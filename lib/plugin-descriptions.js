export const PLUGIN_DESCRIPTIONS_ZH = Object.freeze({
  '@ccchase/dsh-plugin-wechat': '微信桥接插件：在微信里和 DSH Agent 对话。',
  '@copylee/dsh-computer-use': '电脑控制：让 AI 看屏幕、点鼠标、敲键盘操作 Windows；按应用授权，按 Esc 可暂停，还能圈画指示和划禁区。',
  '@deepseek-ai/dsh-experimental-cot-translation-bundle': '实验功能：把模型展开的推理过程自动翻译，同时保留原文。',
  '@khorsheed/dsh-gamedev-suite': '游戏开发模式：和 Agent 一起设计、试玩、调参、管理版本，做出小游戏。',
  '@linxin666/dsh-remote-web-ui': '扫码配对远程访问：手机和电脑共用同一个 DSH Web 界面，支持局域网、Cloudflare 隧道和设备会话管理。',
  '@linxin666/dsh-web-all': 'DSH Web 界面多功能合集：任务看板、桌宠、皮肤中心、插件市场等一站安装。',
  '@liustack/modlens': '给纯文本模型加视觉：通过免费 Antigravity CLI 读图和看像素。',
  '@liustack/modsearch': '免费网页搜索、X 搜索和网页抓取，无需注册或 API Key，适合没有原生联网能力的模型。',
  '@local/plugin-usage-monitor': '在插件页看每个插件用了几次、哪里慢或报错，也能看模型调用的 token 和异常；发现问题可一键复制交给 AI 排查。',
  '@nanmicoder/dsh-agent-teams': '多智能体团队协作：队长、成员、带依赖的任务和消息沟通，用自然语言驱动，带树形监视器。',
  '@wxg-prc-cpg/dsh-weknora': '把 WeKnora 知识库接进 DSH：语义搜索、文档阅读和基于知识库的问答。',
  'billion-context': '上下文压缩插件：缩小上下文窗口、少用 token，让单个会话可以跑很久。',
  'ds-harness-remote': '基于 P2P 和端到端加密的远程访问，从网页或手机连接 DeepSeek Harness、Codex、Claude Code 等工作区。',
  'dsh-agent-desktop': '把 agent-desktop 命令行封装成 9 个 DSH 工具，用于本地桌面自动化：截图、点击、输入、启动程序。',
  'dsh-approval-gate': '自动审批门控：模型先判断写入或命令是否可回补，安全操作自动放行，危险操作转人工确认。',
  'dsh-ego-browser': '浏览器自动化插件：提供 34 个浏览器操作工具和实时观看面板，可做网页操作、鼠标交互和下载捕获。',
  'dsh-game-material-master': '游戏素材大师：生成八方向图、图片、序列帧、音乐和音效，还带地图编辑器。',
  'dsh-guizang-design': '歸藏设计：生成网页 PPT、图文卡片、网页排版，帮助去 AI 味，带示例作品库。',
  'dsh-help-me-to-ask': '提问引导：在模型动手前先问清目标、交付物和验收标准，把模糊需求整理成任务说明。',
  'dsh-image-gen': '给 DeepSeek Harness 接入图片生成和编辑，支持 Gemini、OpenAI、Seedream、DashScope、本地 ComfyUI 等。',
  'dsh-our-free-model': '免登录使用 DeepSeek、Kimi 等模型，也支持多种账号渠道；包含账号池、积分领取、本地网关和运行日志。',
  'dsh-peak-valley-meter': '峰谷时计：看峰谷时段、价格、倒计时和调用消耗。',
  'dsh-plugin-wallpaper-engine': '把本机 Wallpaper Engine 壁纸变成网页背景，支持动态场景、视频、毛玻璃和自定义外观。',
  'dsh-pocket': '把 DeepSeek Harness 装进口袋：手机扫码后同步访问电脑上的 DSH，局域网和公网都能用。',
  'dsh-startup-screen': 'DSH 启动界面与动画：带访问授权流程、中文标题和界面音效，可自定义显示参数。',
  'dsh-superpowers-teams': '多智能体团队：内置 16 个 Superpowers 技能、11 个角色和从需求到集成的流程，可配置每个角色的模型。',
  'dsh-vision-router': '给纯文本 DSH Agent 加视觉：内置免费视觉链路和像素级工具；远程视觉服务会收到图片内容。',
  'dsh-whale-widget': '界面右下角的余额小鲸鱼挂件：显示余额、今日已用和峰谷价格，支持自定义气泡、样式和角色。',
  'dshmarket': '插件市场：在 DSH 里浏览、搜索、一键安装社区插件。',
})

const CJK = /[\u3400-\u9fff]/
const autoTranslations = new Map()

export function isChineseText(text) {
  return typeof text === 'string' && CJK.test(text)
}

export function descriptionNeedsTranslation(name, description) {
  if (Object.prototype.hasOwnProperty.call(PLUGIN_DESCRIPTIONS_ZH, name)) return false
  const text = typeof description === 'string' ? description.trim() : ''
  if (text.length === 0 || CJK.test(text)) return false
  return !autoTranslations.has(text)
}

export function rememberPluginTranslation(source, translated) {
  if (typeof source !== 'string' || typeof translated !== 'string') return false
  const text = translated.trim()
  if (text.length === 0 || !CJK.test(text)) return false
  autoTranslations.set(source.trim(), text)
  return true
}

export function localizedPluginDescription(name, description) {
  const override = Object.prototype.hasOwnProperty.call(PLUGIN_DESCRIPTIONS_ZH, name)
    ? PLUGIN_DESCRIPTIONS_ZH[name]
    : undefined
  if (typeof override === 'string') return override
  const text = typeof description === 'string' ? description.trim() : ''
  if (text.length === 0) return ''
  if (CJK.test(text)) return text
  return autoTranslations.get(text) ?? text
}
