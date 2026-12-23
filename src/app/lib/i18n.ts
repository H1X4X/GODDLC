import { useSyncExternalStore } from 'react'

import { pushState } from './cloudState'

// Lightweight interface language switch (English / Français / العربية),
// synced across devices. Keys are the English UI strings; missing
// translations fall back to English.

export type Lang = 'en' | 'fr' | 'ar'

const STORAGE_KEY = 'goddlc-lang'
const STRINGS: Record<Exclude<Lang, 'en'>, Record<string, string>> = {
  fr: {
    Library: 'Bibliothèque',
    Review: 'Révision',
    Search: 'Recherche',
    Progress: 'Progrès',
    Settings: 'Paramètres',
    Import: 'Importer',
    'New deck': 'Nouvelle matière',
    'Daily goal': 'Objectif du jour',
    'Daily review': 'Révision du jour',
    'Recommended next': 'À réviser en priorité',
    'Continue where you left off': 'Reprendre où vous en étiez',
    'Keep it fresh': 'Garder le rythme',
    'Start a deck': 'Commencer une matière',
    'Your decks': 'Vos matières',
    'Search cards': 'Rechercher une carte',
    'Ask AI': 'Demander à l’IA',
    'Add cards': 'Ajouter des cartes',
    'Edit deck': 'Modifier la matière',
    'Delete deck': 'Supprimer la matière',
    'Export deck (JSON)': 'Exporter la matière (JSON)',
    'Print cheat sheet': 'Imprimer la fiche',
    'Generate cards with AI': 'Générer des cartes avec l’IA',
    Exam: 'Examen',
    QCM: 'QCM',
    Flashcards: 'Cartes',
    Learn: 'Apprendre',
    Match: 'Association',
    'Write the answer': 'Écrire la réponse',
    'Fix my mistakes': 'Corriger mes erreurs',
    Videos: 'Vidéos',
    Cards: 'Cartes',
    'Show answer': 'Voir la réponse',
    Again: 'À revoir',
    Hard: 'Difficile',
    Good: 'Bien',
    Easy: 'Facile',
    Appearance: 'Apparence',
    Light: 'Clair',
    Dark: 'Sombre',
    System: 'Système',
    Language: 'Langue',
    Storage: 'Stockage',
    Data: 'Données',
    'Export all decks': 'Exporter toutes les matières',
    'Restore starter decks': 'Restaurer les matières de départ',
    'Clear library': 'Vider la bibliothèque',
    Export: 'Exporter',
    Restore: 'Restaurer',
    Clear: 'Vider',
    Cancel: 'Annuler',
    Save: 'Enregistrer',
    Delete: 'Supprimer',
    Undo: 'Annuler',
    'Deck deleted': 'Matière supprimée',
    'Card deleted': 'Carte supprimée',
    'Deck exported': 'Matière exportée',
    'Deck created': 'Matière créée',
    'Back to deck': 'Retour à la matière',
    'Back to library': 'Retour à la bibliothèque',
    'Start exam': 'Commencer l’examen',
    'Exam mode': 'Mode examen',
    'Submit exam': 'Rendre l’examen',
    Retry: 'Réessayer',
    Previous: 'Précédent',
    Next: 'Suivant',
    Corrections: 'Corrections',
    'Exam finished': 'Examen terminé',
    'Your answer': 'Votre réponse',
    Correct: 'Bonne réponse',
    Today: 'Aujourd’hui',
    'Study next': 'À étudier',
    'Cards to review per day': 'Cartes à réviser par jour',
    'Search decks, cards, videos…': 'Rechercher des matières, cartes, vidéos…',
    'Search everything': 'Rechercher partout',
    'No results': 'Aucun résultat',
    Decks: 'Matières',
    'Keyboard shortcuts': 'Raccourcis clavier',
    'Focus timer (25 min)': 'Minuteur de concentration (25 min)',
    'Good morning': 'Bonjour',
    'Good afternoon': 'Bon après-midi',
    'Good evening': 'Bonsoir',
    'Watched': 'Vu',
    'Mark watched': 'Marquer comme vu',
    'Add note': 'Ajouter une note',
    'Edit note': 'Modifier la note',
    Generate: 'Générer',
    Exit: 'Quitter',
    'Open keyboard shortcuts': 'Ouvrir les raccourcis clavier',
    'Focus global search': 'Aller à la recherche',
    'Flip the current flashcard': 'Retourner la carte',
    'Rate Again / Hard / Good / Easy after flipping': 'Noter : À revoir / Difficile / Bien / Facile',
    'Again / Good on flashcards and review': 'À revoir / Bien sur les cartes',
    'Choose a QCM or exam option': 'Choisir une option QCM ou examen',
    'Close dialogs': 'Fermer les fenêtres',
    'Work faster without reaching for the mouse.': 'Travaillez plus vite sans la souris.',
    Sources: 'Cours & TD',
    'Course & TD pages': 'Pages du cours et des TD',
    'All course PDFs →': 'Tous les PDF du cours →',
    'Exercises, TD & exam': 'Exercices, TD et examen',
    'Open PDF page': 'Ouvrir la page du PDF',
  },
  ar: {
    Library: 'المكتبة',
    Review: 'المراجعة',
    Search: 'البحث',
    Progress: 'التقدم',
    Settings: 'الإعدادات',
    Import: 'استيراد',
    'New deck': 'مجموعة جديدة',
    'Daily goal': 'الهدف اليومي',
    'Daily review': 'المراجعة اليومية',
    'Recommended next': 'التالي الموصى به',
    'Continue where you left off': 'أكمل من حيث توقفت',
    'Keep it fresh': 'حافظ على مستواك',
    'Start a deck': 'ابدأ مجموعة',
    'Your decks': 'مجموعاتك',
    'Search cards': 'ابحث في البطاقات',
    'Ask AI': 'اسأل الذكاء الاصطناعي',
    'Add cards': 'إضافة بطاقات',
    'Edit deck': 'تعديل المجموعة',
    'Delete deck': 'حذف المجموعة',
    'Export deck (JSON)': 'تصدير المجموعة (JSON)',
    'Print cheat sheet': 'طباعة ورقة المراجعة',
    'Generate cards with AI': 'توليد بطاقات بالذكاء الاصطناعي',
    Exam: 'امتحان',
    QCM: 'اختيار من متعدد',
    Flashcards: 'بطاقات تعليمية',
    Learn: 'تعلّم',
    Match: 'مطابقة',
    'Write the answer': 'اكتب الجواب',
    'Fix my mistakes': 'صحح أخطائي',
    Videos: 'فيديوهات',
    Cards: 'البطاقات',
    'Show answer': 'أظهر الجواب',
    Again: 'أعد',
    Hard: 'صعب',
    Good: 'جيد',
    Easy: 'سهل',
    Appearance: 'المظهر',
    Light: 'فاتح',
    Dark: 'داكن',
    System: 'النظام',
    Language: 'اللغة',
    Storage: 'التخزين',
    Data: 'البيانات',
    'Export all decks': 'تصدير كل المجموعات',
    'Restore starter decks': 'استعادة المجموعات الأساسية',
    'Clear library': 'مسح المكتبة',
    Export: 'تصدير',
    Restore: 'استعادة',
    Clear: 'مسح',
    Cancel: 'إلغاء',
    Save: 'حفظ',
    Delete: 'حذف',
    Undo: 'تراجع',
    'Deck deleted': 'تم حذف المجموعة',
    'Card deleted': 'تم حذف البطاقة',
    'Deck exported': 'تم تصدير المجموعة',
    'Deck created': 'تم إنشاء المجموعة',
    'Back to deck': 'رجوع إلى المجموعة',
    'Back to library': 'رجوع إلى المكتبة',
    'Start exam': 'ابدأ الامتحان',
    'Exam mode': 'وضع الامتحان',
    'Submit exam': 'سلّم الامتحان',
    Retry: 'إعادة المحاولة',
    Previous: 'السابق',
    Next: 'التالي',
    Corrections: 'التصحيحات',
    'Exam finished': 'انتهى الامتحان',
    'Your answer': 'جوابك',
    Correct: 'الإجابة الصحيحة',
    Today: 'اليوم',
    'Study next': 'ادرس التالي',
    'Cards to review per day': 'بطاقات للمراجعة يوميًا',
    'Search decks, cards, videos…': 'ابحث في المجموعات والبطاقات والفيديوهات…',
    'Search everything': 'ابحث في كل شيء',
    'No results': 'لا توجد نتائج',
    Decks: 'المجموعات',
    'Keyboard shortcuts': 'اختصارات لوحة المفاتيح',
    'Focus timer (25 min)': 'مؤقت التركيز (25 دقيقة)',
    'Good morning': 'صباح الخير',
    'Good afternoon': 'مساء الخير',
    'Good evening': 'مساء الخير',
    Watched: 'تمت المشاهدة',
    'Mark watched': 'علّم كمشاهد',
    'Add note': 'أضف ملاحظة',
    'Edit note': 'عدّل الملاحظة',
    Generate: 'توليد',
    Exit: 'خروج',
    'Open keyboard shortcuts': 'فتح اختصارات لوحة المفاتيح',
    'Focus global search': 'الانتقال إلى البحث',
    'Flip the current flashcard': 'اقلب البطاقة الحالية',
    'Rate Again / Hard / Good / Easy after flipping': 'قيّم: أعد / صعب / جيد / سهل',
    'Again / Good on flashcards and review': 'أعد / جيد في البطاقات',
    'Choose a QCM or exam option': 'اختر جوابًا في QCM أو الامتحان',
    'Close dialogs': 'إغلاق النوافذ',
    'Work faster without reaching for the mouse.': 'اعمل أسرع دون استخدام الفأرة.',
    Sources: 'المصادر',
    'Course & TD pages': 'صفحات الدرس والتمارين',
    'All course PDFs →': 'كل ملفات PDF →',
    'Exercises, TD & exam': 'تمارين وأعمال موجهة وامتحان',
    'Open PDF page': 'افتح صفحة PDF',
  },
}

function readStored(): Lang {
  if (typeof window === 'undefined') return 'en'
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'fr' || value === 'ar' || value === 'en' ? value : 'en'
  } catch {
    return 'en'
  }
}

let lang: Lang = readStored()
const listeners = new Set<() => void>()

function applyDom(next: Lang) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = next
  document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr'
}

export function applyLang(next: Lang, sync = true) {
  lang = next
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
  }
  applyDom(next)
  for (const listener of listeners) listener()
  if (sync) void pushState({ lang: next })
}

/** Apply a language fetched from the server without sending it back. */
export function hydrateLang(next: Lang) {
  applyLang(next, false)
}

export function translate(next: Lang, key: string): string {
  if (next === 'en') return key
  return STRINGS[next][key] ?? key
}

export function tGlobal(key: string): string {
  return translate(lang, key)
}

export function useI18n() {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => lang,
    () => 'en' as Lang,
  )
  return { lang: current, setLang: applyLang, t: (key: string) => translate(current, key) }
}

if (typeof window !== 'undefined') {
  applyDom(lang)
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return
    const next = event.newValue
    if (next === 'en' || next === 'fr' || next === 'ar') {
      lang = next
      applyDom(lang)
      for (const listener of listeners) listener()
    }
  })
}
