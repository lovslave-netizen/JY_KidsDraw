/** 일정 시간 누르고 있어야 실행한다. */
export class Hold {
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(private ms: number, private onDone: () => void) {}

  start(): void {
    this.cancel()
    this.timer = setTimeout(this.onDone, this.ms)
  }

  cancel(): void {
    clearTimeout(this.timer)
  }
}
