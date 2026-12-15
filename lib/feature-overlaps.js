const CATEGORIES = [
  {
    id: 'remote-access',
    pattern: /远程访问|远程连接|扫码配对|手机扫码|从网页或手机|装进口袋|remote access|scan-to-pair|p2p.*(?:encrypt|加密)/i,
  },
  {
    id: 'agent-teams',
    pattern: /多智能体|多代理|agent\s*teams|multi-agent\s*team|superpowers-style multi-agent/i,
  },
  {
    id: 'desktop-automation',
    pattern: /电脑控制|桌面自动化|本地桌面自动化|看屏幕.{0,20}(?:点鼠标|敲键盘)|gui automation|agent-desktop|computer use/i,
  },
  {
    id: 'vision',
    pattern: /加视觉|视觉链路|视觉能力|读图|识图|vision router|modlens/i,
  },
  {
    id: 'image-generation',
    pattern: /图片生成|图像生成|image generation|image-gen|seedream|comfyui|游戏素材大师/i,
  },
  {
    id: 'plugin-market',
    pattern: /插件市场|插件商店|plugin market|marketplace|community plugin/i,
  },
]

export function detectFeatureOverlaps(plugins, { originalDescriptions } = {}) {
  const list = Array.isArray(plugins) ? plugins : []
  const groups = []
  for (const category of CATEGORIES) {
    const members = []
    for (const plugin of list) {
      const original = originalDescriptions instanceof Map ? originalDescriptions.get(plugin.name) : undefined
      const text = [
        plugin.name,
        plugin.title,
        plugin.description,
        original,
        ...(Array.isArray(plugin.tools) ? plugin.tools.map(tool => tool?.name) : []),
      ].filter(part => typeof part === 'string' && part.length > 0).join(' ')
      if (category.pattern.test(text)) {
        members.push({ name: plugin.name, title: plugin.title || plugin.name })
      }
    }
    if (members.length >= 2) groups.push({ id: category.id, plugins: members })
  }
  return groups
}
