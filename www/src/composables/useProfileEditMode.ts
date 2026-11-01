import { ref } from 'vue'

export type ProfileEditMode = 'temperature' | 'structure'

// Edit mode is intentionally not persisted in the browser: a fresh session
// starts in temperature mode.
const mode = ref<ProfileEditMode>('temperature')

export function useProfileEditMode() {
  function setMode(next: ProfileEditMode) {
    mode.value = next
  }

  return { mode, setMode }
}
