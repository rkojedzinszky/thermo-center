import { describe, it, expect, vi, beforeEach } from 'vitest'
import api from '../utils/api'
import { useDayTypes } from '../composables/useDayTypes'
import { makeDayType } from './factories'

vi.mock('../utils/api', () => ({
  default: {
    listDayType: vi.fn(),
  },
}))

const mockedApi = api as unknown as {
  listDayType: ReturnType<typeof vi.fn>
}

describe('useDayTypes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedApi.listDayType.mockResolvedValue({
      objects: [makeDayType(1, 'workday')],
      meta: {},
    })
  })

  it('shares one request between concurrent loads', async () => {
    const { dayTypes, loadDayTypes } = useDayTypes()

    const first = loadDayTypes()
    const second = loadDayTypes()

    expect(mockedApi.listDayType).toHaveBeenCalledTimes(1)

    await Promise.all([first, second])
    expect(dayTypes.value).toHaveLength(1)
    expect(dayTypes.value[0]?.name).toBe('workday')
  })

  it('fetches again after the previous load settled', async () => {
    const { loadDayTypes } = useDayTypes()

    await loadDayTypes()
    await loadDayTypes()

    expect(mockedApi.listDayType).toHaveBeenCalledTimes(2)
  })
})
