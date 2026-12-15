export class RefreshCoalescer {
  constructor(run) {
    if (typeof run !== 'function') throw new TypeError('run must be a function')
    this.run = run
    this.running = null
    this.queued = false
  }

  get current() {
    return this.running
  }

  trigger() {
    if (this.running !== null) {
      this.queued = true
      return this.running
    }
    this.running = (async () => {
      try {
        do {
          this.queued = false
          await this.run()
        } while (this.queued)
      } finally {
        this.running = null
      }
    })()
    return this.running
  }
}
