import { describe, it, expect } from 'vitest'
import { FetchError } from '../api'
import { createRequestTracker, isAbortError } from '../utils/latestRequest'

describe('createRequestTracker', () => {
  it('aborts the previous signal when a new request begins', () => {
    const tracker = createRequestTracker()

    const first = tracker.begin()
    expect(first.aborted).toBe(false)

    const second = tracker.begin()
    expect(first.aborted).toBe(true)
    expect(second.aborted).toBe(false)
  })

  it('cancel aborts the current request and clears it', () => {
    const tracker = createRequestTracker()

    const signal = tracker.begin()
    tracker.cancel()
    expect(signal.aborted).toBe(true)

    // A later begin still works after a cancel.
    const next = tracker.begin()
    expect(next.aborted).toBe(false)
  })

  it('cancel without an in-flight request is a no-op', () => {
    const tracker = createRequestTracker()
    expect(() => tracker.cancel()).not.toThrow()
  })
})

describe('isAbortError', () => {
  it('recognizes AbortError DOMExceptions', () => {
    expect(isAbortError(new DOMException('Aborted', 'AbortError'))).toBe(true)
  })

  it('recognizes aborts wrapped by the generated client', () => {
    // The generated runtime wraps a rejected fetch in a FetchError whose
    // cause holds the original error.
    const wrapped = new FetchError(new DOMException('Aborted', 'AbortError'))

    expect(isAbortError(wrapped)).toBe(true)
    expect(isAbortError(new FetchError(wrapped))).toBe(true)
  })

  it('recognizes abort-shaped objects without an instanceof check', () => {
    expect(isAbortError({ name: 'AbortError' })).toBe(true)
  })

  it('rejects other errors and non-errors', () => {
    expect(isAbortError(new DOMException('Timeout', 'TimeoutError'))).toBe(false)
    expect(isAbortError(new FetchError(new Error('boom')))).toBe(false)
    expect(isAbortError(new Error('boom'))).toBe(false)
    expect(isAbortError('boom')).toBe(false)
    expect(isAbortError(null)).toBe(false)
  })
})
