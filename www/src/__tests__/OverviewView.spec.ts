import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import OverviewView from '../views/OverviewView.vue'
import { useSensorAddDialog } from '../composables/useSensorAddDialog'

vi.mock('../composables/useSensors', async () => {
  const { ref } = await import('vue')
  return {
    useSensors: () => ({
      orderedSensors: ref([]),
      loadSensors: vi.fn(),
      updateSensor: vi.fn(),
      updateSensorDirect: vi.fn(),
      removeSensor: vi.fn(),
      reorder: vi.fn(),
    }),
  }
})

vi.mock('../composables/useOverviewViewMode', async () => {
  const { ref } = await import('vue')
  return {
    useOverviewViewMode: () => ({
      viewMode: ref('cards'),
      reorderMode: ref(false),
    }),
  }
})

vi.mock('../services/websocket', () => ({
  subscribeToWebSocket: vi.fn(() => vi.fn()),
}))

const { isOpen, close } = useSensorAddDialog()

beforeEach(() => {
  close()
})

describe('OverviewView add sensor dialog', () => {
  it('stays closed until the shared add action opens it', async () => {
    const wrapper = mount(OverviewView)

    expect(wrapper.find('.dialog-title').exists()).toBe(false)

    isOpen.value = true
    await nextTick()

    expect(wrapper.find('.dialog-title').text()).toBe('Add Sensor')
  })

  it('closes the dialog through the shared state when cancelled', async () => {
    isOpen.value = true

    const wrapper = mount(OverviewView)
    await nextTick()

    const cancel = wrapper.findAll('button').find((button) => button.text() === 'Cancel')
    expect(cancel).toBeDefined()
    await cancel!.trigger('click')

    expect(isOpen.value).toBe(false)
    expect(wrapper.find('.dialog-title').exists()).toBe(false)
  })
})
