import { traditionalChinese } from './zhTW'

export type Language = 'en' | 'zh-TW'
export const preferenceKey = 'habitatLanguage'

export function detectLanguage(tag: string): Language {
  const locale = tag.replaceAll('_', '-').toLowerCase()
  return /^zh-(?:hant(?:-|$)|tw(?:-|$)|hk(?:-|$)|mo(?:-|$))/.test(locale) ? 'zh-TW' : 'en'
}

function initialLanguage(): Language {
  if (typeof document === 'undefined') return 'en'
  try {
    const saved = localStorage.getItem(preferenceKey)
    if (saved === 'en' || saved === 'zh-TW') return saved
  } catch {
    /* The preference can still change in memory. */
  }
  return detectLanguage(navigator.language)
}

let current = initialLanguage()
const listeners = new Set<() => void>()
export const language = () => current
export const isChinese = () => current === 'zh-TW'
export function subscribeLanguage(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}

export function setLanguage(value: Language) {
  current = value
  try {
    localStorage.setItem(preferenceKey, value)
  } catch {
    /* Session only. */
  }
  listeners.forEach((notify) => notify())
}

// Only use UI messages as keys. Interpolated user values are never looked up.
export function tr(message: string, variables?: Record<string, string | number>) {
  const text =
    isChinese() && Object.hasOwn(traditionalChinese, message) ? traditionalChinese[message] : message
  if (!variables) return text
  return text.replace(/\{(\w+)\}/g, (token, key) =>
    Object.hasOwn(variables, key) ? String(variables[key]) : token,
  )
}

export function matchesLabel(label: string, query: string) {
  const q = query.trim().toLowerCase()
  return label.toLowerCase().includes(q) || tr(label).toLowerCase().includes(q)
}

export function isComposing(event: KeyboardEvent) {
  return event.isComposing || event.keyCode === 229
}
