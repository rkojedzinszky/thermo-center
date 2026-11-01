import { computed, ref } from 'vue'
import { useControls } from '@/composables/useControls'
import { useDayTypes } from '@/composables/useDayTypes'
import { useProfiles } from '@/composables/useProfiles'

const pendingReloads = ref(0)

export type ProfileGroupAxis = 'sensor' | 'daytype'

/** True while a schedule reload is in flight. */
const isReloading = computed(() => pendingReloads.value > 0)

/**
 * Schedule data is always refetched, never served from a long-lived cache.
 * Base lists (controls + day types) load once when the Schedules view is
 * activated; every sensor/day change then fetches only its filtered
 * `?control=` / `?daytype=` profile slice. All reloads flush pending edits
 * first.
 *
 * Selection and grouping are intentionally not persisted: the view opens on
 * the first sensor, and each grouping starts at its first item.
 */
export function useScheduleReload() {
  async function withReload(work: () => Promise<void>): Promise<void> {
    pendingReloads.value++
    try {
      await work()
    } finally {
      pendingReloads.value--
    }
  }

  /** First loaded sensor, used as the default selection. */
  function firstSensorId(): number | null {
    return useControls().orderedControls.value[0]?.id ?? null
  }

  /** First loaded day type, used as the default selection. */
  function firstDaytypeId(): number | null {
    return useDayTypes().dayTypes.value[0]?.id ?? null
  }

  /**
   * Initial load for the Schedules view: base lists in parallel, then the
   * first item's filtered profile slice for the currently active grouping.
   */
  async function reloadInitialView(
    getAxis: () => ProfileGroupAxis = () => 'sensor',
  ): Promise<void> {
    await withReload(async () => {
      const { flushAll, clearEntries, loadEntriesFor } = useProfiles()
      const { loadControls } = useControls()
      const { loadDayTypes } = useDayTypes()

      // Flush debounced temperature edits first: clearing drops local state,
      // so reloading without flushing would drop unsaved input.
      await flushAll()
      clearEntries()
      await Promise.all([loadDayTypes(), loadControls()])

      // Read the grouping after loading: the user may have toggled it while
      // the base lists were in flight.
      const axis = getAxis()
      if (axis === 'daytype') {
        const id = firstDaytypeId()
        if (id != null) await loadEntriesFor({ daytype: id })
      } else {
        const id = firstSensorId()
        if (id != null) await loadEntriesFor({ control: id })
      }
    })
  }

  /** Refetch only the profile slice for one sensor (base lists stay as-is). */
  async function reloadSensorView(controlId: number): Promise<void> {
    await withReload(async () => {
      const { flushAll, clearEntries, loadEntriesFor } = useProfiles()
      await flushAll()
      clearEntries()
      await loadEntriesFor({ control: controlId })
    })
  }

  /** Refetch only the profile slice for one day type (base lists stay as-is). */
  async function reloadDaytypeView(daytypeId: number): Promise<void> {
    await withReload(async () => {
      const { flushAll, clearEntries, loadEntriesFor } = useProfiles()
      await flushAll()
      clearEntries()
      await loadEntriesFor({ daytype: daytypeId })
    })
  }

  /**
   * Abort the in-flight profile slice fetch (e.g. when leaving the Schedules
   * view). Base lists are shared app-wide state, never cancelled; pending
   * writes are deliberately left alone.
   */
  function cancelReloads(): void {
    useProfiles().cancelLoads()
  }

  return {
    isReloading,
    reloadInitialView,
    reloadSensorView,
    reloadDaytypeView,
    firstSensorId,
    firstDaytypeId,
    cancelReloads,
  }
}
