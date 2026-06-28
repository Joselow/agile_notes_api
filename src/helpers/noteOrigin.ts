import { APP_NOTE_ORIGIN, DEFAULT_NOTE_ORIGIN } from '../constants/noteCategory.js'

export function normalizeNoteOrigin(origin: unknown): string {
  if (typeof origin === 'string' && origin.trim()) {
    return origin.trim().slice(0, 30)
  }
  return DEFAULT_NOTE_ORIGIN
}

export function isAppOrigin(origin: string): boolean {
  return origin === APP_NOTE_ORIGIN
}
