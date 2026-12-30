import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { LimitWindow, View } from '../types'
import { DAY, NIGHT } from './panorama'

const MINUTE = 60_000
const THEME_CHECK = 5_000
const VSCODE_SETTINGS = 'Library/Application Support/Code/User/settings.json'
const CELLS = 10
const TITLES: Record<string, string> = { five_hour: '5h', seven_day: '7d' }

const view = atom({ plugin: 'gory', key: 'view' } as const, null)

const toWindows = (limits: SessionRateLimit[]): LimitWindow[] =>
  limits
    .filter(limit => limit.kind in TITLES)
    .map(limit => ({
      kind: limit.kind,
      percent: limit.percentUsed,
      resetsAt: limit.resetsAt ? Date.parse(limit.resetsAt) : null,
    }))

const isWindow = (value: unknown): value is LimitWindow => {
  const w = value as LimitWindow | null

  return typeof w?.kind === 'string' && typeof w.percent === 'number' && (w.resetsAt === null || typeof w.resetsAt === 'number')
}

// Обратный отсчёт, а не время на часах: он верен при любом TZ процесса.
const left = (ms: number) => {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)

  if (days > 0) return `${days} д ${hours} ч`
  if (hours > 0) return `${hours} ч ${minutes % 60} мин`

  return `${minutes} мин`
}

const tone = (percent: number) => (percent >= 85 ? 'error' : percent >= 60 ? 'warning' : 'success')

const bar = (percent: number) => {
  const full = Math.min(CELLS, Math.max(percent > 0 ? 1 : 0, Math.round((percent / 100) * CELLS)))

  return { full: '▰'.repeat(full), rest: '▱'.repeat(CELLS - full) }
}

// Ночь или день решает название темы VS Code. Файл читается локально, берётся только эта строка.
const readIsNight = async ($: EngineInterface) => {
  try {
    const settings = await $.fs.read(`${await $.env.get('HOME')}/${VSCODE_SETTINGS}`)
    const theme = /^\s*"workbench\.colorTheme"\s*:\s*"([^"]*)"/m.exec(settings)?.[1] ?? ''

    return /dark|night|black|ночь/i.test(theme)
  } catch {
    return false
  }
}

// Последние показания лежат в $.store: лимиты общие на аккаунт, поэтому их видят все сессии.
const refresh = async ($: EngineInterface) => {
  const [stored, isArtHidden, isNight, now] = await Promise.all([
    $.store.get('windows'),
    $.store.get('isArtHidden'),
    readIsNight($),
    $.clock.now(),
  ])
  const windows = (Array.isArray(stored) ? stored.filter(isWindow) : []).filter(w => w.resetsAt === null || w.resetsAt > now)
  const next: View = { windows, isArtShown: isArtHidden !== true, isNight, now }
  const current = await read($, view)

  // Запись перерисовывает полосу и заново шлёт картинку в вебвью: пишем, только если на экране что-то поменяется.
  if (current !== null && look(current) === look(next)) return

  await update($, view, () => next)
}

// То, что видно в полосе: тема, картинка, проценты и отсчёт до сброса с точностью до минуты.
const look = (v: View) =>
  JSON.stringify([v.isNight, v.isArtShown, v.windows.map(w => [w.kind, w.percent, w.resetsAt === null ? null : left(w.resetsAt - v.now)])])

const save = async ($: EngineInterface, limits: SessionRateLimit[]) => {
  const windows = toWindows(limits)

  if (windows.length > 0) await $.store.set('windows', windows)

  await refresh($)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'gory', description: 'Показать или скрыть панораму гор (лимиты остаются)' })

    // Показания в $.store могли прийти из другой сессии и быть свежее: здесь их не затираем.
    const isEmpty = !Array.isArray(await $.store.get('windows'))
    await save($, isEmpty ? (await $.session.usage()).rateLimits : [])
    $.clock.every(MINUTE, () => void refresh($))
    $.clock.every(THEME_CHECK, async () => {
      const current = await read($, view)

      if (current !== null && current.isNight !== (await readIsNight($))) await refresh($)
    })

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await save($, e.rateLimits)

    return next(e)
  })

  on('command.run', { command: 'gory' }, async $ => {
    const isArtHidden = (await $.store.get('isArtHidden')) !== true
    await $.store.set('isArtHidden', isArtHidden)
    await refresh($)

    return { text: isArtHidden ? 'Панорама скрыта' : 'Панорама показана' }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const current = await read($, view)

    if (e.props.hasSurvey || current === null) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const limits =
      current.windows.length === 0 ? (
        <Text dimColor>Лимиты появятся после первого ответа</Text>
      ) : (
        <Box flexDirection="row" flexWrap="wrap" columnGap={3}>
          {current.windows.map(w => (
            <Text>
              <Text bold>{TITLES[w.kind]} </Text>
              <Text color={tone(w.percent)}>{bar(w.percent).full}</Text>
              <Text dimColor>{bar(w.percent).rest}</Text>
              <Text> {Math.round(w.percent)}%</Text>
              {w.resetsAt !== null && <Text dimColor> · сброс через {left(w.resetsAt - current.now)}</Text>}
            </Text>
          ))}
        </Box>
      )

    if (e.surface !== 'vscode' || !current.isArtShown) return limits

    const { Svg } = $.ui.resolve(e)

    return (
      <Box flexDirection="column" rowGap={1}>
        <Svg source={current.isNight ? NIGHT : DAY} alt="Кавказские горы со снежными вершинами и вайнахскими башнями вдали" />
        {limits}
      </Box>
    )
  })
}
