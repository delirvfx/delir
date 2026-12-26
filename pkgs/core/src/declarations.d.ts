declare module 'bezier-easing' {
  const _: any
  export = _
}

declare module 'node-timecodes' {
  interface TimeCodeOptions {
    frameRate?: number
    ms?: boolean
  }
  export function toSeconds(timecode: string): number
  export function fromSeconds(seconds: number, option?: TimeCodeOptions): string
}

declare module 'p5' {
  const _: any
  export = _
}
