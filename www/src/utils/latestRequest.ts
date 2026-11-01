/**
 * "Latest request wins" with explicit cancellation.
 *
 * `begin()` aborts any in-flight request and returns the signal for a new one;
 * `cancel()` aborts the current request without starting another (e.g. when
 * leaving a page). Controllers are aborted, never reused, so a superseded
 * response cannot land and the browser drops the network work.
 */
export interface RequestTracker {
  begin(): AbortSignal
  cancel(): void
}

export function createRequestTracker(): RequestTracker {
  let current: AbortController | null = null

  return {
    begin(): AbortSignal {
      current?.abort()
      current = new AbortController()
      return current.signal
    },
    cancel(): void {
      current?.abort()
      current = null
    },
  }
}

/**
 * True when a rejected request was cancelled via its AbortSignal.
 *
 * Cancellation can arrive wrapped: the generated API client turns every fetch
 * rejection into a `FetchError` whose `cause` holds the original DOMException.
 * Duck-typing on `name` and walking the cause chain recognizes both the raw
 * error and its wrappers.
 */
export function isAbortError(error: unknown): boolean {
  // Bounded walk: real chains are one or two levels (FetchError -> DOMException).
  let current: unknown = error
  for (let depth = 0; depth < 5 && current != null; depth++) {
    if (typeof current === 'object' && (current as { name?: unknown }).name === 'AbortError') {
      return true
    }
    current = (current as { cause?: unknown }).cause
  }
  return false
}
