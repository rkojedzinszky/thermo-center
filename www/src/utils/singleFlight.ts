/**
 * Coalesces concurrent calls into one in-flight request.
 *
 * While the task is pending every caller shares the same promise; once it
 * settles, the next call starts a fresh task. This is the right semantic for
 * shared, idempotent loads (base lists): unlike "latest request wins"
 * cancellation, an awaiting caller always observes the loaded data instead of
 * an early return caused by a superseding call.
 */
export function createSingleFlight(task: () => Promise<void>): () => Promise<void> {
  let pending: Promise<void> | null = null

  return function run(): Promise<void> {
    if (pending) return pending

    const promise = task()
    pending = promise
    // Clear the slot once settled, unless a newer task already replaced it.
    const clear = () => {
      if (pending === promise) pending = null
    }
    void promise.then(clear, clear)
    return promise
  }
}
