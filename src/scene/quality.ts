export const qualityOptions = ['Automatic', 'Full', 'Draft'] as const
export type Quality = (typeof qualityOptions)[number]

export function savedQuality(): Quality {
  try {
    const pref = localStorage.getItem('habitatDisplay')
    return qualityOptions.find((q) => q === pref) ?? 'Automatic'
  } catch {
    return 'Automatic'
  }
}

export function displayBudget(mode: Quality, software: boolean, dpr: number) {
  const draft = mode === 'Draft' || (mode === 'Automatic' && software)
  return draft
    ? { ratio: Math.min(1, dpr * 0.75), shadow: 1024 }
    : { ratio: Math.min(2, dpr), shadow: 2048 }
}
