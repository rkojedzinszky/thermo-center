import { describe, it, expect, vi } from 'vitest'
import { createSingleFlight } from '../utils/singleFlight'

describe('createSingleFlight', () => {
  it('shares one task between concurrent calls', async () => {
    let resolveTask!: () => void
    const task = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveTask = resolve
        }),
    )
    const run = createSingleFlight(task)

    const first = run()
    const second = run()
    const third = run()

    expect(task).toHaveBeenCalledTimes(1)
    expect(second).toBe(first)
    expect(third).toBe(first)

    resolveTask()
    await Promise.all([first, second, third])
  })

  it('starts a new task after the previous one settled', async () => {
    const task = vi.fn(async () => {})
    const run = createSingleFlight(task)

    await run()
    await run()

    expect(task).toHaveBeenCalledTimes(2)
  })

  it('allows a retry after a failure', async () => {
    const task = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined)
    const run = createSingleFlight(task)

    await expect(run()).rejects.toThrow('boom')
    await run()

    expect(task).toHaveBeenCalledTimes(2)
  })
})
