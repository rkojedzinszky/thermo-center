import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SensorEditDialog from '../components/SensorEditDialog.vue'
import api from '../utils/api'
import type { ConfigureSensorTask, THSensor } from '../api'

vi.mock('../utils/api', () => ({
  default: {
    createConfigureSensorTask: vi.fn(),
    getConfigureSensorTask: vi.fn(),
    patchSensor: vi.fn(),
    deleteSensor: vi.fn(),
  },
}))

const mockedApi = api as unknown as {
  createConfigureSensorTask: ReturnType<typeof vi.fn>
  getConfigureSensorTask: ReturnType<typeof vi.fn>
  patchSensor: ReturnType<typeof vi.fn>
  deleteSensor: ReturnType<typeof vi.fn>
}

function makeTask(overrides: Partial<ConfigureSensorTask> = {}): ConfigureSensorTask {
  return {
    resourceUri: '/api/v1/configuresensortask/1/',
    id: 1,
    sensorId: 5,
    sensorName: 'Attic',
    created: new Date('2026-01-01T12:00:00Z'),
    started: null,
    firstDiscovery: null,
    lastDiscovery: null,
    finished: null,
    error: null,
    ...overrides,
  }
}

function makeSensor(): THSensor {
  return {
    resourceUri: '/api/v1/thsensor/5/',
    id: 5,
    name: 'Attic',
    temperature: 18,
    humidity: 55,
    lastTsf: null,
    valid: null,
  }
}

let wrapper: ReturnType<typeof mount> | undefined

beforeEach(() => {
  vi.clearAllMocks()
  mockedApi.createConfigureSensorTask.mockResolvedValue(makeTask())
  mockedApi.getConfigureSensorTask.mockResolvedValue(makeTask())
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('SensorEditDialog create mode', () => {
  it('renders the Add Sensor title and name input', () => {
    wrapper = mount(SensorEditDialog, {
      props: { sensor: null, open: true, mode: 'create' },
    })

    expect(wrapper.find('.dialog-title').text()).toBe('Add Sensor')
    expect(wrapper.find('input#sensor-name').exists()).toBe(true)
    expect(wrapper.find('.btn-configure').exists()).toBe(false)
    expect(wrapper.find('.btn-delete').exists()).toBe(false)
  })

  it('disables Add until a non-empty name is entered', async () => {
    wrapper = mount(SensorEditDialog, {
      props: { sensor: null, open: true, mode: 'create' },
    })

    const button = wrapper.find('.btn-save')
    expect(button.attributes('disabled')).toBeDefined()

    await wrapper.find('input#sensor-name').setValue('Attic')

    expect(button.attributes('disabled')).toBeUndefined()
  })

  it('creates the sensor by name and emits the assigned sensor id', async () => {
    wrapper = mount(SensorEditDialog, {
      props: { sensor: null, open: true, mode: 'create' },
    })

    await wrapper.find('input#sensor-name').setValue('  Attic  ')
    await wrapper.find('.btn-save').trigger('click')
    await flushPromises()

    expect(mockedApi.createConfigureSensorTask).toHaveBeenCalledWith({
      configureSensorTaskW: { sensorName: 'Attic' },
    })
    expect(wrapper.emitted('created')?.[0]).toEqual([5])
    expect(wrapper.find('.dialog-title').text()).toBe('Configure Sensor')
    expect(wrapper.text()).toContain('Attic')
    expect(wrapper.text()).toContain('5')
  })

  it('shows an error and stays on the form when creation fails', async () => {
    mockedApi.createConfigureSensorTask.mockRejectedValue(new Error('No free sensor id'))

    wrapper = mount(SensorEditDialog, {
      props: { sensor: null, open: true, mode: 'create' },
    })

    await wrapper.find('input#sensor-name').setValue('Attic')
    await wrapper.find('.btn-save').trigger('click')
    await flushPromises()

    expect(wrapper.find('.error-message').text()).toContain('No free sensor id')
    expect(wrapper.find('.dialog-title').text()).toBe('Add Sensor')
    expect(wrapper.emitted('created')).toBeUndefined()
  })

  it('retries with the sensor id instead of creating another sensor', async () => {
    mockedApi.createConfigureSensorTask.mockResolvedValueOnce(
      makeTask({ finished: new Date('2026-01-01T12:01:00Z'), error: 'Configuration failed' }),
    )

    wrapper = mount(SensorEditDialog, {
      props: { sensor: null, open: true, mode: 'create' },
    })

    await wrapper.find('input#sensor-name').setValue('Attic')
    await wrapper.find('.btn-save').trigger('click')
    await flushPromises()

    const retryButton = wrapper.findAll('button').find((button) => button.text() === 'Retry')
    expect(retryButton).toBeDefined()

    mockedApi.createConfigureSensorTask.mockResolvedValueOnce(makeTask({ id: 2 }))
    await retryButton!.trigger('click')
    await flushPromises()

    expect(mockedApi.createConfigureSensorTask).toHaveBeenLastCalledWith({
      configureSensorTaskW: { sensorId: 5 },
    })
  })
})

describe('SensorEditDialog edit mode', () => {
  it('keeps the existing edit controls', () => {
    wrapper = mount(SensorEditDialog, {
      props: { sensor: makeSensor(), open: true },
    })

    expect(wrapper.find('.dialog-title').text()).toBe('Edit Sensor')
    expect(wrapper.find('.btn-configure').exists()).toBe(true)
    expect(wrapper.find('.btn-save').exists()).toBe(true)
    expect(wrapper.find('.btn-delete').exists()).toBe(true)
  })
})
