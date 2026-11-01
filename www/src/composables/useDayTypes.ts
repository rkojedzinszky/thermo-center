import { ref, computed } from 'vue'
import api from '@/utils/api'
import type { DayType } from '@/api'
import { createSingleFlight } from '@/utils/singleFlight'

const dayTypesMap = ref<Map<number, DayType>>(new Map())

const dayTypes = computed<DayType[]>(() => Array.from(dayTypesMap.value.values()))

// Day types are shared between the schedule editor and the calendar. One
// in-flight load is shared by all callers instead of being cancelled, so
// awaiting callers always observe the loaded data.
const loadDayTypes = createSingleFlight(async () => {
  try {
    const result = await api.listDayType({})
    const items: DayType[] = result.objects ?? []
    const newMap = new Map<number, DayType>()
    for (const dayType of items) {
      newMap.set(dayType.id, dayType)
    }
    dayTypesMap.value = newMap
  } catch (error) {
    console.error('Failed to load day types:', error)
  }
})

export function useDayTypes() {
  return { dayTypes, loadDayTypes }
}
