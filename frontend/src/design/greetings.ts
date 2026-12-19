import type { LanguageCode } from '../types/api'

/**
 * Native time-of-day greetings (Yorùbá, Naijá Pidgin, English).
 * Unicode NFC. Yorùbá day parts: owurọ̀ (morning), ọ̀sán (afternoon/midday), ìrọ̀lẹ́ (evening), alẹ́ (night).
 */
const GREETINGS: Record<LanguageCode, { morning: string; afternoon: string; evening: string; night: string }> = {
  yo: {
    morning: 'Ẹ káàrọ̀',
    afternoon: 'Ẹ káàsán',
    evening: 'Ẹ kú ìrọ̀lẹ́',
    night: 'Ẹ káalẹ́',
  },
  pcm: {
    morning: 'Good morning o',
    afternoon: 'Good afternoon o',
    evening: 'Good evening o',
    night: 'Good night o',
  },
  en: {
    morning: 'Good morning',
    afternoon: 'Good afternoon',
    evening: 'Good evening',
    night: 'Good night',
  },
}

export function getGreeting(language: LanguageCode, date: Date = new Date()): string {
  const hour = date.getHours()
  const part =
    hour >= 5 && hour < 12
      ? 'morning'
      : hour >= 12 && hour < 17
        ? 'afternoon'
        : hour >= 17 && hour < 21
          ? 'evening'
          : 'night'
  return GREETINGS[language][part]
}
