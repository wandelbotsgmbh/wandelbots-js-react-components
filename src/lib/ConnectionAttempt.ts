import type { AutoReconnectingWebsocket } from "@wandelbots/nova-js"
import type { Nova } from "@wandelbots/nova-js/v2"

/**
 * One attempt to connect to a motion group: the websockets it opens and the
 * steps it waits for. If the attempt fails or its `signal` cancels it,
 * `close` disposes its websockets, so none of them keeps reconnecting.
 */
export class ConnectionAttempt {
  private readonly websockets: AutoReconnectingWebsocket[] = []

  constructor(
    private readonly nova: Nova,
    private readonly signal?: AbortSignal,
  ) {
    signal?.throwIfAborted()
  }

  openWebsocket(path: string) {
    const websocket = this.nova.openReconnectingWebsocket(path)
    this.websockets.push(websocket)
    return websocket
  }

  /** Waits for a step, or rejects with the signal's reason when cancelled */
  step<T>(promise: Promise<T>): Promise<T> {
    const signal = this.signal
    if (!signal) return promise

    return new Promise<T>((resolve, reject) => {
      const cancel = () => reject(signal.reason)
      if (signal.aborted) {
        cancel()
        return
      }
      signal.addEventListener("abort", cancel, { once: true })
      promise
        .then(resolve, reject)
        .finally(() => signal.removeEventListener("abort", cancel))
    })
  }

  /** Disposes the websockets of a failed or cancelled attempt */
  close() {
    for (const websocket of this.websockets.splice(0)) websocket.dispose()
  }
}
