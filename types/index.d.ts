export type LimitWindow = { kind: string; percent: number; resetsAt: number | null }
export type View = { windows: LimitWindow[]; isArtShown: boolean; isNight: boolean; now: number }

declare module 'claude-code' {
  interface PluginState {
    gory: { view: View | null }
  }
}
