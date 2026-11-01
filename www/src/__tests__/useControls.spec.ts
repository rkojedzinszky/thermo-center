import { describe, it, expect, vi, beforeEach } from 'vitest'
import api from '../utils/api'
import { useControls } from '../composables/useControls'
import { makeControl } from './factories'

vi.mock('../utils/api', () => ({
  default: {
    listControl: vi.fn(),
  },
}))

const mockedApi = api as unknown as {
  listControl: ReturnType<typeof vi.fn>
}

describe('useControls', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedApi.listControl.mockResolvedValue({
      objects: [makeControl(1, 'Living Room')],
      meta: {},
    })
  })

  it('shares one request between concurrent loads', async () => {
    const { orderedControls, loadControls } = useControls()

    const first = loadControls()
    const second = loadControls()

    expect(mockedApi.listControl).toHaveBeenCalledTimes(1)

    await Promise.all([first, second])
    expect(orderedControls.value).toHaveLength(1)
    expect(orderedControls.value[0]?.name).toBe('Living Room')
  })

  it('fetches again after the previous load settled', async () => {
    const { loadControls } = useControls()

    await loadControls()
    await loadControls()

    expect(mockedApi.listControl).toHaveBeenCalledTimes(2)
  })
})
