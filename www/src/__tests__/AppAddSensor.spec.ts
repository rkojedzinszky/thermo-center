import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { nextTick } from 'vue'
import App from '../App.vue'
import { useSensorAddDialog } from '../composables/useSensorAddDialog'

const authState = vi.hoisted(() => ({ isLoggedIn: true, isAdmin: true }))

vi.mock('../composables/useAuth', async () => {
  const { ref, computed } = await import('vue')
  return {
    useAuth: () => ({
      session: ref({ username: 'admin', isAdmin: authState.isAdmin }),
      isLoggedIn: computed(() => authState.isLoggedIn),
      isAdmin: computed(() => authState.isAdmin),
      logout: vi.fn(),
    }),
  }
})

vi.mock('../composables/useWebSocketSync', () => ({
  useWebSocketSync: vi.fn(),
}))

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/overview',
        name: 'overview',
        component: { template: '<div class="overview-stub" />' },
        meta: { requiresAuth: true },
      },
      {
        path: '/heating',
        name: 'heating',
        component: { template: '<div class="heating-stub" />' },
        meta: { requiresAuth: true },
      },
    ],
  })
}

const { isOpen, close } = useSensorAddDialog()

let wrapper: ReturnType<typeof mount> | undefined

beforeEach(() => {
  document.body.innerHTML = ''
  authState.isAdmin = true
  close()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('App add sensor action', () => {
  it('navigates from heating to overview and opens the add dialog', async () => {
    const router = makeRouter()
    await router.push('/heating')
    await router.isReady()

    wrapper = mount(App, { global: { plugins: [router] } })
    await flushPromises()

    await wrapper.find('.menu-button').trigger('click')
    await nextTick()

    const addSensorEntry = Array.from(
      document.body.querySelectorAll<HTMLElement>('.menu-dropdown .menu-link'),
    ).find((entry) => entry.textContent?.includes('Add sensor'))
    expect(addSensorEntry).toBeDefined()

    addSensorEntry?.click()
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('overview')
    expect(isOpen.value).toBe(true)
  })
})
