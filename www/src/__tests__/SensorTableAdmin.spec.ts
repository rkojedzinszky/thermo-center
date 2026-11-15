import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import SensorTable from '../components/SensorTable.vue'
import type { THSensor } from '../api'

const authState = vi.hoisted(() => ({ isAdmin: false }))

vi.mock('../composables/useAuth', async () => {
  const { computed } = await import('vue')
  return {
    useAuth: () => ({
      isAdmin: computed(() => authState.isAdmin),
    }),
  }
})

const sensors: THSensor[] = [
  {
    resourceUri: '/api/v1/thsensor/1/',
    id: 1,
    name: 'Kitchen',
    temperature: 23.2,
    humidity: 48,
    lastTsf: Math.floor(Date.now() / 1000),
    valid: true,
  },
]

beforeEach(() => {
  authState.isAdmin = false
})

describe('SensorTable admin actions', () => {
  it('shows the Actions column and Edit button for admins in the full table', () => {
    authState.isAdmin = true

    const wrapper = mount(SensorTable, {
      props: { sensors, isExpanded: true },
    })

    const headers = wrapper.findAll('th.th').map((header) => header.text())
    expect(headers).toContain('Actions')
    expect(wrapper.findAll('.action-button')).toHaveLength(1)
    expect(wrapper.find('.action-button').text()).toBe('Edit')
  })

  it('hides the Actions column and Edit button for non-admins', () => {
    authState.isAdmin = false

    const wrapper = mount(SensorTable, {
      props: { sensors, isExpanded: true },
    })

    const headers = wrapper.findAll('th.th').map((header) => header.text())
    expect(headers).not.toContain('Actions')
    expect(wrapper.find('.action-button').exists()).toBe(false)
  })
})
