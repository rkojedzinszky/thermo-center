import { ref, computed } from 'vue'
import api from '@/utils/api'
import type { Control } from '@/api'
import { createSingleFlight } from '@/utils/singleFlight'

const controlsMap = ref<Map<number, Control>>(new Map())

const orderedControls = computed<Control[]>(() => {
  return Array.from(controlsMap.value.values())
})

// Controls are shared across views (sensor cards, schedule editor, websocket
// resync). Concurrent loads share one request instead of cancelling each
// other, so every awaiting caller observes the loaded data.
const loadControls = createSingleFlight(async () => {
  try {
    const result = await api.listControl({})
    const items: Control[] = result.objects ?? []
    const newMap = new Map<number, Control>()
    for (const c of items) {
      newMap.set(c.sensorId, c)
    }
    controlsMap.value = newMap
  } catch (error) {
    console.error('Failed to load controls:', error)
  }
})

export function useControls() {
  function updateControlDirect(updated: Control) {
    controlsMap.value.set(updated.sensorId, updated)
  }

  async function updateControl(sensorId: number) {
    // Only fetch if this control is already known (was fetched via list call)
    if (!controlsMap.value.has(sensorId)) {
      return
    }
    try {
      const control = await api.listControl({ sensorId: sensorId }).then((res) => res.objects?.[0])
      if (control) {
        updateControlDirect(control)
      }
    } catch {
      // ignore errors
    }
  }

  return {
    orderedControls,
    loadControls,
    updateControlDirect,
    updateControl,
  }
}
