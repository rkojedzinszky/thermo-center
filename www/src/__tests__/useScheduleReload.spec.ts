import { describe, it, expect, vi, beforeEach } from 'vitest'
import api from '../utils/api'
import { FetchError } from '../api'
import { useScheduleReload } from '../composables/useScheduleReload'
import { useProfiles } from '../composables/useProfiles'
import { useControls } from '../composables/useControls'
import { CONTROL_URI, DAYTYPE_URI, makeControl, makeDayType, makeProfile } from './factories'

vi.mock('../utils/api', () => ({
  default: {
    listProfile: vi.fn(),
    createProfile: vi.fn(),
    patchProfile: vi.fn(),
    deleteProfile: vi.fn(),
    getProfile: vi.fn(),
    listControl: vi.fn(),
    listDayType: vi.fn(),
  },
}))

const mockedApi = api as unknown as {
  listProfile: ReturnType<typeof vi.fn>
  patchProfile: ReturnType<typeof vi.fn>
  listControl: ReturnType<typeof vi.fn>
  listDayType: ReturnType<typeof vi.fn>
}

describe('useScheduleReload', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedApi.listProfile.mockResolvedValue({ objects: [], meta: {} })
    mockedApi.listControl.mockResolvedValue({ objects: [], meta: {} })
    mockedApi.listDayType.mockResolvedValue({ objects: [], meta: {} })
    mockedApi.patchProfile.mockResolvedValue(makeProfile(1, '06:00:00', 23))
  })

  it('loads base lists then the first sensor slice', async () => {
    mockedApi.listControl.mockResolvedValue({
      objects: [makeControl(1, 'Living Room'), makeControl(2, 'Bedroom')],
      meta: {},
    })
    mockedApi.listDayType.mockResolvedValue({
      objects: [makeDayType(1, 'workday')],
      meta: {},
    })

    const { reloadInitialView } = useScheduleReload()
    await reloadInitialView()

    expect(mockedApi.listControl).toHaveBeenCalledTimes(1)
    expect(mockedApi.listDayType).toHaveBeenCalledTimes(1)
    // No unfiltered profile fetch: only the default (first) sensor's slice.
    expect(mockedApi.listProfile).toHaveBeenCalledTimes(1)
    expect(mockedApi.listProfile).toHaveBeenCalledWith(
      { control: 1 },
      { signal: expect.anything() },
    )
  })

  it('loads the day-type slice when the grouping switched during loading', async () => {
    mockedApi.listControl.mockResolvedValue({
      objects: [makeControl(1, 'Living Room')],
      meta: {},
    })
    mockedApi.listDayType.mockResolvedValue({
      objects: [makeDayType(1, 'workday'), makeDayType(2, 'Sunday')],
      meta: {},
    })

    const { reloadInitialView } = useScheduleReload()
    await reloadInitialView(() => 'daytype')

    expect(mockedApi.listProfile).toHaveBeenCalledTimes(1)
    expect(mockedApi.listProfile).toHaveBeenCalledWith(
      { daytype: 1 },
      { signal: expect.anything() },
    )
  })

  it('loads the slice when a base-list load overlaps the initial load', async () => {
    mockedApi.listControl.mockResolvedValue({
      objects: [makeControl(1, 'Living Room')],
      meta: {},
    })
    mockedApi.listDayType.mockResolvedValue({
      objects: [makeDayType(1, 'workday')],
      meta: {},
    })

    const { reloadInitialView } = useScheduleReload()
    const { loadControls } = useControls()

    // The websocket's onConnected handler may race the view's own load.
    const pending = reloadInitialView()
    void loadControls()
    await pending

    // One shared request, and the slice still loads afterwards.
    expect(mockedApi.listControl).toHaveBeenCalledTimes(1)
    expect(mockedApi.listProfile).toHaveBeenCalledWith(
      { control: 1 },
      { signal: expect.anything() },
    )
  })

  it('ignores previously persisted selection state', async () => {
    mockedApi.listControl.mockResolvedValue({
      objects: [makeControl(1, 'Living Room'), makeControl(2, 'Bedroom')],
      meta: {},
    })
    mockedApi.listDayType.mockResolvedValue({
      objects: [makeDayType(1, 'workday'), makeDayType(2, 'Sunday')],
      meta: {},
    })
    // Keys from older versions must have no effect and must not be rewritten.
    localStorage.setItem('profile_group_axis', 'daytype')
    localStorage.setItem('profile_sensor', '2')
    localStorage.setItem('profile_daytype', '2')

    const { reloadInitialView } = useScheduleReload()
    await reloadInitialView()

    expect(mockedApi.listProfile).toHaveBeenCalledWith(
      { control: 1 },
      { signal: expect.anything() },
    )
    expect(localStorage.getItem('profile_group_axis')).toBe('daytype')
    expect(localStorage.getItem('profile_sensor')).toBe('2')
    expect(localStorage.getItem('profile_daytype')).toBe('2')
  })

  it('skips the profile fetch when there is nothing to select', async () => {
    const { reloadInitialView } = useScheduleReload()
    await reloadInitialView()

    expect(mockedApi.listControl).toHaveBeenCalledTimes(1)
    expect(mockedApi.listDayType).toHaveBeenCalledTimes(1)
    expect(mockedApi.listProfile).not.toHaveBeenCalled()
  })

  it('flushes pending edits before reloading a sensor slice', async () => {
    mockedApi.listProfile.mockResolvedValue({
      objects: [makeProfile(1, '06:00:00', 20)],
      meta: {},
    })
    const { loadEntriesFor, entriesFor, setEntryTemp } = useProfiles()
    await loadEntriesFor({})
    expect(mockedApi.listProfile).toHaveBeenCalledTimes(1)

    setEntryTemp(1, 23)
    expect(entriesFor('/api/v1/control/1/', '/api/v1/daytype/1/')[0]?.targetTemp).toBe(23)

    const { reloadSensorView } = useScheduleReload()
    await reloadSensorView(1)

    // Pending temperature edit is persisted, not wiped by the reload.
    expect(mockedApi.patchProfile).toHaveBeenCalledWith({
      id: 1,
      patchProfileRequest: { targetTemp: 23 },
    })
    expect(mockedApi.listProfile).toHaveBeenLastCalledWith(
      { control: 1 },
      { signal: expect.anything() },
    )
  })

  it('reports reloading state while in flight', async () => {
    let resolveList!: (value: { objects: never[]; meta: object }) => void
    mockedApi.listProfile.mockReturnValue(
      new Promise((resolve) => {
        resolveList = resolve
      }),
    )

    const { reloadSensorView, isReloading } = useScheduleReload()
    expect(isReloading.value).toBe(false)

    const promise = reloadSensorView(1)
    expect(isReloading.value).toBe(true)

    resolveList({ objects: [], meta: {} })
    await promise
    expect(isReloading.value).toBe(false)
  })

  it('fetches only the filtered slice when reloading a sensor view', async () => {
    const { reloadSensorView } = useScheduleReload()
    await reloadSensorView(2)

    expect(mockedApi.listProfile).toHaveBeenCalledWith(
      { control: 2 },
      { signal: expect.anything() },
    )
    expect(mockedApi.listControl).not.toHaveBeenCalled()
    expect(mockedApi.listDayType).not.toHaveBeenCalled()
  })

  it('fetches only the filtered slice when reloading a day type view', async () => {
    const { reloadDaytypeView } = useScheduleReload()
    await reloadDaytypeView(2)

    expect(mockedApi.listProfile).toHaveBeenCalledWith(
      { daytype: 2 },
      { signal: expect.anything() },
    )
    expect(mockedApi.listControl).not.toHaveBeenCalled()
    expect(mockedApi.listDayType).not.toHaveBeenCalled()
  })

  it('clears stale entries while the fresh slice is in flight', async () => {
    mockedApi.listProfile.mockResolvedValueOnce({
      objects: [makeProfile(1, '06:00:00', 20)],
      meta: {},
    })
    const { loadEntriesFor, entriesFor } = useProfiles()
    await loadEntriesFor({})
    expect(entriesFor(CONTROL_URI, DAYTYPE_URI)).toHaveLength(1)

    let resolveSlice!: (value: { objects: ReturnType<typeof makeProfile>[]; meta: object }) => void
    mockedApi.listProfile.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSlice = resolve
      }),
    )

    const { reloadSensorView } = useScheduleReload()
    const pending = reloadSensorView(2)

    // No stale rows during the flight: the old slice is dropped immediately.
    await vi.waitFor(() => expect(entriesFor(CONTROL_URI, DAYTYPE_URI)).toHaveLength(0))

    resolveSlice({ objects: [makeProfile(9, '09:00:00', 21)], meta: {} })
    await pending
    expect(entriesFor(CONTROL_URI, DAYTYPE_URI)).toHaveLength(1)
    expect(entriesFor(CONTROL_URI, DAYTYPE_URI)[0]?.id).toBe(9)
  })

  it('clears a previous visit’s entries on initial load', async () => {
    mockedApi.listProfile.mockResolvedValueOnce({
      objects: [makeProfile(1, '06:00:00', 20)],
      meta: {},
    })
    const { loadEntriesFor, entriesFor } = useProfiles()
    await loadEntriesFor({})
    expect(entriesFor(CONTROL_URI, DAYTYPE_URI)).toHaveLength(1)

    mockedApi.listControl.mockResolvedValue({
      objects: [makeControl(1, 'Living Room')],
      meta: {},
    })
    mockedApi.listDayType.mockResolvedValue({
      objects: [makeDayType(1, 'workday')],
      meta: {},
    })
    let resolveSlice!: (value: { objects: never[]; meta: object }) => void
    mockedApi.listProfile.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSlice = resolve
      }),
    )

    const { reloadInitialView } = useScheduleReload()
    const pending = reloadInitialView()

    await vi.waitFor(() => expect(entriesFor(CONTROL_URI, DAYTYPE_URI)).toHaveLength(0))

    resolveSlice({ objects: [], meta: {} })
    await pending
    expect(mockedApi.listProfile).toHaveBeenLastCalledWith(
      { control: 1 },
      { signal: expect.anything() },
    )
  })

  it('aborts an in-flight slice when reloads are cancelled', async () => {
    let signal!: AbortSignal
    mockedApi.listProfile.mockImplementationOnce((_params: unknown, init?: RequestInit) => {
      signal = init?.signal as AbortSignal
      return new Promise((_resolve, reject) => {
        // Same wrapped shape the generated client throws on abort.
        signal.addEventListener('abort', () =>
          reject(new FetchError(new DOMException('Aborted', 'AbortError'))),
        )
      })
    })

    const { reloadSensorView, cancelReloads, isReloading } = useScheduleReload()
    const { lastError } = useProfiles()
    const pending = reloadSensorView(1)
    await vi.waitFor(() => expect(mockedApi.listProfile).toHaveBeenCalledTimes(1))
    cancelReloads()
    await pending

    expect(signal.aborted).toBe(true)
    expect(isReloading.value).toBe(false)
    // A cancelled fetch must not surface as an error.
    expect(lastError.value).toBeNull()
  })
})
