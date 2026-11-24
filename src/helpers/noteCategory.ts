import {
  DEFAULT_NOTE_CATEGORY,
  LEGACY_CATEGORY_MAP,
  NOTE_CATEGORIES,
  PREFIX_CATEGORY_MAP,
  type NoteCategoryKey,
} from '../constants/noteCategory.js'

export function normalizeCategory(input: string | undefined | null): NoteCategoryKey {
  const raw = (input ?? DEFAULT_NOTE_CATEGORY).trim()
  const lower = raw.toLowerCase()
  if (NOTE_CATEGORIES.includes(lower as NoteCategoryKey)) {
    return lower as NoteCategoryKey
  }
  const mapped = LEGACY_CATEGORY_MAP[raw]
  if (mapped) return mapped
  return DEFAULT_NOTE_CATEGORY
}

export function isValidCategory(input: string): boolean {
  const lower = input.trim().toLowerCase()
  return NOTE_CATEGORIES.includes(lower as NoteCategoryKey)
}

export function parseExternalNoteContent(content: string): {
  category: NoteCategoryKey
  content: string
} {
  const trimmed = content.trimStart()
  const match = trimmed.match(/^([^:\s]+):\s?/)
  if (match) {
    const token = match[1]!.toLowerCase()
    const category = PREFIX_CATEGORY_MAP[token]
    if (category) {
      return {
        category,
        content: trimmed.slice(match[0].length),
      }
    }
  }
  return { category: DEFAULT_NOTE_CATEGORY, content: trimmed }
}

export function isCompletableCategory(category: string | undefined | null): boolean {
  const normalized = normalizeCategory(category)
  return normalized === 'task' || normalized === 'por_estudiar'
}
