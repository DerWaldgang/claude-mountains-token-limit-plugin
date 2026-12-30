import { expect, mock, test } from 'claude-code/testing'

const BAND = {
  plugin: 'gory',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 100, scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const

for (const [theme, isNight] of [['Горы', false], ['Горы · Ночь', true]] as const)
test(`тема «${theme}»: панорама и лимиты в VS Code, в терминале только лимиты`, async ($, on) => {
  const at = Date.parse('2026-12-11T10:00:00Z')
  mock.clock(on, { now: at })
  mock.store(on)
  mock.env(on, { HOME: '/home' })
  on('fs.read', () => ({ value: `{\n  "workbench.colorTheme": "${theme}",\n}` }) as never)
  on('command.register', () => ({ value: { command: 'gory' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: {
      startedAt: at,
      context: {},
      rateLimits: [
        { kind: 'five_hour', percentUsed: 34, resetsAt: '2026-12-11T12:10:00Z' },
        { kind: 'seven_day', percentUsed: 61.4, resetsAt: '2026-12-14T13:00:00Z' },
      ],
    },
  }) as never)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })

  for (const surface of ['vscode', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface } as never)
    expect(await ui.find({ type: 'Text', text: /34%.*2 ч 10 мин/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /61%.*3 д 3 ч/ })).toBeDefined()
    const art = (await ui.find({ type: 'Svg' } as never)) as { props: { source: string } } | undefined
    expect(Boolean(art)).toBe(surface === 'vscode')
    if (art) expect(art.props.source.includes('#131c2b')).toBe(isNight)
    // Вебвью VS Code растеризует картинку сам: держим её лёгкой, без фильтров и clip-path.
    if (art) expect(art.props.source.length < 40_000 && !/<filter|clip-path/.test(art.props.source)).toBe(true)
    await ui.unmount()
  }
})
