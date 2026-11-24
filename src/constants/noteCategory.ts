/** Stored lowercase; accepts legacy Title Case from DB */
export const NOTE_CATEGORIES = [
  'task',
  'frase',
  'por_estudiar',
  'aprendizaje',
  'million-dollar-idea',
  'apunte',
] as const

export type NoteCategoryKey = (typeof NOTE_CATEGORIES)[number]

export const LEGACY_CATEGORY_MAP: Record<string, NoteCategoryKey> = {
  Task: 'task',
  Frase: 'frase',
  'Por Estudiar': 'por_estudiar',
  Apunte: 'apunte',
  Aprendizaje: 'aprendizaje',
}

/** External note prefix token → category (IM:, T:, F:, E:, A:) */
export const PREFIX_CATEGORY_MAP: Record<string, NoteCategoryKey> = {
  im: 'million-dollar-idea',
  t: 'task',
  f: 'frase',
  e: 'por_estudiar',
  a: 'aprendizaje',
}

export const DEFAULT_NOTE_CATEGORY: NoteCategoryKey = 'apunte'

export const APP_NOTE_ORIGIN = 'app'

export const DEFAULT_NOTE_ORIGIN = 'whatsapp'
