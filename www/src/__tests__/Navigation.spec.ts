import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import Navigation from '@/components/Navigation.vue'
import navigationSource from '@/components/Navigation.vue?raw'
import { createRouter, createMemoryHistory } from 'vue-router'

const navigationStyles = navigationSource.match(/<style scoped>([\s\S]*?)<\/style>/)?.[1] ?? ''

// jsdom resolves rem values to px in computed styles. Compare lengths in
// pixels so the assertions do not depend on the source unit.
function toPixels(value: string): number {
  const amount = Number.parseFloat(value)
  if (value.endsWith('rem')) {
    const rootFontSize = Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize)
    return amount * (Number.isFinite(rootFontSize) ? rootFontSize : 16)
  }
  return amount
}

describe('Navigation Dropdown Visibility', () => {
  let wrapper: ReturnType<typeof mount>

  beforeEach(() => {
    // cleanup any previous teleported dropdowns between tests
    document.body.innerHTML = ''

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/overview', name: 'overview', component: { template: '<div>Overview</div>' } },
        { path: '/heating', name: 'heating', component: { template: '<div>Heating</div>' } },
      ],
    })

    wrapper = mount(Navigation, {
      props: { current: 'overview' },
      global: {
        plugins: [router],
      },
    })
  })

  afterEach(() => {
    wrapper.unmount()
  })

  it('should render menu button', () => {
    const button = wrapper.find('.menu-button')
    expect(button.exists()).toBe(true)
  })

  it('should hide dropdown initially', () => {
    const dropdown = document.body.querySelector('.menu-dropdown')
    expect(dropdown).toBeNull()
  })

  it('should show dropdown when button is clicked', async () => {
    const button = wrapper.find('.menu-button')
    await button.trigger('click')
    await nextTick()
    const dropdown = document.body.querySelector('.menu-dropdown')
    expect(dropdown).not.toBeNull()
  })

  it('dropdown should not be clipped by parent overflow', async () => {
    const button = wrapper.find('.menu-button')
    await button.trigger('click')
    await nextTick()

    const navMenu = wrapper.find('.nav-menu')
    const dropdown = document.body.querySelector('.menu-dropdown') as HTMLElement | null
    expect(dropdown).not.toBeNull()

    // Check computed styles
    const navMenuStyles = window.getComputedStyle(navMenu.element as HTMLElement)
    const dropdownStyles = window.getComputedStyle(dropdown as HTMLElement)

    console.log('nav-menu overflow:', navMenuStyles.overflow)
    console.log('nav-menu position:', navMenuStyles.position)
    console.log('dropdown z-index:', dropdownStyles.zIndex)
    console.log('dropdown position:', dropdownStyles.position)

    // Verify no overflow is clipping the dropdown
    expect(navMenuStyles.overflow).not.toBe('hidden')
  })

  it('dropdown should render into document body (teleport)', async () => {
    const button = wrapper.find('.menu-button')
    await button.trigger('click')
    await nextTick()

    const dropdown = document.body.querySelector('.menu-dropdown') as HTMLElement | null
    expect(dropdown).not.toBeNull()
    expect(dropdown?.parentElement).toBe(document.body)
  })

  it('should close dropdown when menu link is clicked', async () => {
    const button = wrapper.find('.menu-button')
    await button.trigger('click')
    await nextTick()

    let dropdown = document.body.querySelector('.menu-dropdown')
    expect(dropdown).not.toBeNull()

    const firstLink = document.body.querySelector('.menu-dropdown .menu-link') as HTMLElement | null
    expect(firstLink).not.toBeNull()
    firstLink?.click()
    await nextTick()
    dropdown = document.body.querySelector('.menu-dropdown')
    expect(dropdown).toBeNull()
  })

  it('should not close menu when theme submenu is opened', async () => {
    const button = wrapper.find('.menu-button')
    await button.trigger('click')
    await nextTick()

    const themeTrigger = document.body.querySelector(
      '.menu-dropdown .submenu-trigger',
    ) as HTMLElement | null
    expect(themeTrigger).not.toBeNull()

    themeTrigger?.click()
    await nextTick()

    const dropdownOpen = document.body.querySelector('.menu-dropdown')
    const submenuOpen = document.body.querySelector('.menu-dropdown .submenu')

    expect(dropdownOpen).not.toBeNull()
    expect(submenuOpen).not.toBeNull()
  })

  it('should keep menu open after theme item select', async () => {
    const button = wrapper.find('.menu-button')
    await button.trigger('click')
    await nextTick()

    const themeTrigger = document.body.querySelector(
      '.menu-dropdown .submenu-trigger',
    ) as HTMLElement | null
    expect(themeTrigger).not.toBeNull()

    themeTrigger?.click()
    await nextTick()

    const lightTheme = document.body.querySelector(
      '.menu-dropdown .submenu .submenu-item',
    ) as HTMLElement | null
    expect(lightTheme).not.toBeNull()

    lightTheme?.click()
    await nextTick()

    const dropdownStillOpen = document.body.querySelector('.menu-dropdown')
    expect(dropdownStillOpen).not.toBeNull()
  })
})

describe('Navigation add sensor action', () => {
  function mountNavigation(isAdmin: boolean) {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/overview', name: 'overview', component: { template: '<div>Overview</div>' } },
        { path: '/heating', name: 'heating', component: { template: '<div>Heating</div>' } },
      ],
    })

    return mount(Navigation, {
      props: { current: 'overview', isAdmin },
      global: {
        plugins: [router],
      },
    })
  }

  function findAddSensorEntry(): HTMLElement | undefined {
    return Array.from(
      document.body.querySelectorAll<HTMLElement>('.menu-dropdown .menu-link'),
    ).find((entry) => entry.textContent?.includes('Add sensor'))
  }

  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('shows Add sensor for admins and emits addSensor when clicked', async () => {
    const wrapper = mountNavigation(true)

    await wrapper.find('.menu-button').trigger('click')
    await nextTick()

    const addSensorEntry = findAddSensorEntry()
    expect(addSensorEntry).toBeDefined()

    addSensorEntry?.click()
    await nextTick()

    expect(wrapper.emitted('addSensor')).toHaveLength(1)
    expect(document.body.querySelector('.menu-dropdown')).toBeNull()

    wrapper.unmount()
  })

  it('hides Add sensor from non-admins', async () => {
    const wrapper = mountNavigation(false)

    await wrapper.find('.menu-button').trigger('click')
    await nextTick()

    expect(findAddSensorEntry()).toBeUndefined()

    wrapper.unmount()
  })
})

describe('Navigation menu alignment', () => {
  let wrapper: ReturnType<typeof mount>
  let styleElement: HTMLStyleElement

  function menuEntries(): HTMLElement[] {
    return Array.from(document.body.querySelectorAll<HTMLElement>('.menu-dropdown > .menu-link'))
  }

  function findEntry(title: string): HTMLElement {
    const entry = menuEntries().find((item) => item.textContent?.includes(title))
    expect(entry).toBeDefined()
    return entry as HTMLElement
  }

  beforeEach(async () => {
    document.body.innerHTML = ''
    document.head.querySelectorAll('style[data-navigation-test]').forEach((element) => {
      element.remove()
    })

    // Vitest does not inject SFC styles into jsdom by default. Add the
    // component's stylesheet so layout-relevant computed styles are testable.
    styleElement = document.createElement('style')
    styleElement.dataset.navigationTest = 'true'
    styleElement.textContent = navigationStyles
    document.head.appendChild(styleElement)

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/overview', name: 'overview', component: { template: '<div>Overview</div>' } },
        { path: '/heating', name: 'heating', component: { template: '<div>Heating</div>' } },
      ],
    })

    wrapper = mount(Navigation, {
      props: { current: 'overview', isAdmin: true },
      global: {
        plugins: [router],
      },
    })

    await wrapper.find('.menu-button').trigger('click')
    await nextTick()
  })

  afterEach(() => {
    wrapper.unmount()
    styleElement.remove()
  })

  it('places every entry title in the shared label column', () => {
    const entries = menuEntries()
    const titles = entries.map((entry) => entry.querySelector('.menu-label')?.textContent?.trim())

    expect(titles).toEqual([
      'Sensors Overview',
      'Heating Control',
      'Reorder',
      'Add sensor',
      'Theme',
      'Logout',
    ])

    for (const entry of entries) {
      const icon = entry.querySelector('.menu-icon')
      const label = entry.querySelector('.menu-label')

      expect(icon).not.toBeNull()
      expect(label).not.toBeNull()
      expect(icon?.nextElementSibling).toBe(label)
    }
  })

  it('uses the same fixed-size icon slot for every entry icon', () => {
    const icons = menuEntries().map((entry) => entry.querySelector<HTMLElement>('.menu-icon'))
    expect(icons.every((icon) => icon !== null)).toBe(true)

    const slotStyles = icons.map((icon) => {
      const style = window.getComputedStyle(icon as HTMLElement)
      return {
        width: toPixels(style.width),
        minWidth: toPixels(style.minWidth),
        height: toPixels(style.height),
        display: style.display,
        justifyContent: style.justifyContent,
      }
    })

    expect(new Set(slotStyles.map((style) => JSON.stringify(style))).size).toBe(1)
    expect(slotStyles[0]).toEqual({
      width: toPixels('1.25rem'),
      minWidth: toPixels('1.25rem'),
      height: toPixels('1.25rem'),
      // Flex items blockify `inline-flex` to `flex` per the CSS spec.
      display: expect.stringMatching(/^(inline-)?flex$/),
      justifyContent: 'center',
    })
  })

  it('uses a smaller, lighter icon for Add sensor', () => {
    const addEntry = findEntry('Add sensor')
    const icon = addEntry.querySelector<HTMLElement>('.menu-icon')
    expect(icon).not.toBeNull()
    expect(icon?.classList.contains('menu-icon-add')).toBe(true)

    const svg = icon?.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute('stroke-width')).toBe('1.25')

    const iconStyle = window.getComputedStyle(icon as HTMLElement)
    const svgStyle = window.getComputedStyle(svg as SVGElement)
    expect(iconStyle.opacity).toBe('0.7')
    expect(toPixels(svgStyle.width)).toBe(toPixels('0.8rem'))
    expect(toPixels(svgStyle.height)).toBe(toPixels('0.8rem'))
  })
})
