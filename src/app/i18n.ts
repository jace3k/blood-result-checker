import type { Issue } from '../pipeline/extract.ts';

const en = {
  title: 'Blood count scanner',
  language: 'Language',
  intro: 'Point the camera at the printed table. The picture is taken automatically once the table is found and the phone is held still.',
  startCamera: 'Start scanning',
  takePhoto: 'Take a photo',
  choosePhoto: 'Choose a photo',
  privacy: 'Pictures are processed on this device only. They are never uploaded or stored; only the values you confirm are saved, in this browser.',
  disclaimer: 'The app copies printed values. It does not interpret them and does not give medical advice.',
  cancel: 'Cancel',
  reading: 'Reading the values…',
  loading: 'Preparing text recognition…',
  searching: 'Looking for the table. Fit the whole table in the picture.',
  tooSmall: 'Table found, but the print is too small. Move closer.',
  holdStill: 'Table found. Hold still…',
  resultTitle: 'Check the values',
  summaryOk: 'No problems detected. Compare every value with the printout and correct any mistakes.',
  summaryCheck: 'Values that need a closer look: {n}. Compare every value with the printout and correct any mistakes.',
  notFoundInPhoto: 'No results table was found in the picture. Fit the whole table in, avoid glare and try again.',
  photoUnreadable: 'This file could not be opened as a picture.',
  failed: 'Something went wrong while reading the picture. Try again.',
  cameraDenied: 'The browser has no permission to use the camera. Allow it in the browser settings, or use a photo.',
  cameraMissing: 'No camera is available. Use a photo instead.',
  cameraInsecure: 'The browser allows the camera only over a secure connection (https). Use a photo instead.',
  issueRow: 'the row name was not readable',
  issueColumn: 'the column header was not readable',
  issueMissing: 'the row was not found',
  issueUnreadable: 'the value was not readable',
  issueUnsure: 'the reading is uncertain',
  issueFormula: 'does not fit the related values (RBC, HGB, HCT, MCV, MCH, MCHC)',
  issueCharacter: 'part of the printed value was not read, for example a comma or a “<” sign',
  invalidValue: 'Enter a number such as 4,85, or leave the field empty.',
  testDate: 'Date of the test',
  dateMissing: 'Enter the date of the test.',
  emptyNote: 'Empty fields are not saved.',
  nothingToSave: 'There are no values to save.',
  save: 'I have checked the values. Save',
  discard: 'Discard',
  saved: 'Saved on this device.',
  saveFailed: 'The values could not be saved. The browser may be blocking storage, for example in private mode.',
  savedResults: 'Saved results',
  savedNote: 'Results are kept only in this browser. Clearing its data deletes them.',
  noResults: 'Nothing saved yet.',
  resultFrom: 'Result from {date}',
  back: 'Back',
  delete: 'Delete',
  deleteQuestion: 'Delete this result? This cannot be undone.',
  offlineReady: 'Ready to work offline.',
  updateReady: 'A new version is ready.',
  update: 'Update',
};

export type TextKey = keyof typeof en;

const pl: Record<TextKey, string> = {
  title: 'Skaner morfologii krwi',
  language: 'Język',
  intro: 'Skieruj aparat na wydrukowaną tabelę. Zdjęcie zrobi się samo, gdy tabela zostanie znaleziona, a telefon będzie nieruchomy.',
  startCamera: 'Rozpocznij skanowanie',
  takePhoto: 'Zrób zdjęcie',
  choosePhoto: 'Wybierz zdjęcie',
  privacy: 'Zdjęcia są przetwarzane tylko na tym urządzeniu. Nie są nigdzie wysyłane ani zapisywane. W tej przeglądarce zapisują się tylko zatwierdzone wartości.',
  disclaimer: 'Aplikacja przepisuje wydrukowane wartości. Nie interpretuje ich i nie udziela porad medycznych.',
  cancel: 'Anuluj',
  reading: 'Odczytywanie wartości…',
  loading: 'Przygotowywanie rozpoznawania tekstu…',
  searching: 'Szukam tabeli. Ustaw telefon tak, aby było widać ją całą.',
  tooSmall: 'Tabela znaleziona, ale druk jest zbyt mały. Przybliż telefon.',
  holdStill: 'Tabela znaleziona. Nie ruszaj telefonem…',
  resultTitle: 'Sprawdź wartości',
  summaryOk: 'Nie wykryto problemów. Porównaj każdą wartość z wydrukiem i popraw błędy.',
  summaryCheck: 'Wartości wymagające uwagi: {n}. Porównaj każdą wartość z wydrukiem i popraw błędy.',
  notFoundInPhoto: 'Na zdjęciu nie znaleziono tabeli z wynikami. Pokaż całą tabelę, unikaj odblasków i spróbuj ponownie.',
  photoUnreadable: 'Nie udało się otworzyć tego pliku jako zdjęcia.',
  failed: 'Podczas odczytu zdjęcia wystąpił błąd. Spróbuj ponownie.',
  cameraDenied: 'Przeglądarka nie ma dostępu do aparatu. Zezwól na dostęp w ustawieniach przeglądarki albo użyj zdjęcia.',
  cameraMissing: 'Aparat jest niedostępny. Użyj zdjęcia.',
  cameraInsecure: 'Przeglądarka udostępnia aparat tylko przez bezpieczne połączenie (https). Użyj zdjęcia.',
  issueRow: 'nie udało się odczytać nazwy wiersza',
  issueColumn: 'nie udało się odczytać nagłówka kolumny',
  issueMissing: 'nie znaleziono wiersza',
  issueUnreadable: 'nie udało się odczytać wartości',
  issueUnsure: 'odczyt jest niepewny',
  issueFormula: 'nie zgadza się z powiązanymi wartościami (RBC, HGB, HCT, MCV, MCH, MCHC)',
  issueCharacter: 'nie odczytano części wydrukowanej wartości, na przykład przecinka lub znaku „<”',
  invalidValue: 'Wpisz liczbę, na przykład 4,85, albo zostaw puste pole.',
  testDate: 'Data badania',
  dateMissing: 'Podaj datę badania.',
  emptyNote: 'Puste pola nie są zapisywane.',
  nothingToSave: 'Nie ma wartości do zapisania.',
  save: 'Wartości sprawdzone. Zapisz',
  discard: 'Odrzuć',
  saved: 'Zapisano na tym urządzeniu.',
  saveFailed: 'Nie udało się zapisać wartości. Przeglądarka może blokować zapis, na przykład w trybie prywatnym.',
  savedResults: 'Zapisane wyniki',
  savedNote: 'Wyniki są przechowywane tylko w tej przeglądarce. Wyczyszczenie jej danych je usunie.',
  noResults: 'Nic jeszcze nie zapisano.',
  resultFrom: 'Wynik z dnia {date}',
  back: 'Wróć',
  delete: 'Usuń',
  deleteQuestion: 'Usunąć ten wynik? Tej operacji nie można cofnąć.',
  offlineReady: 'Aplikacja działa też bez internetu.',
  updateReady: 'Dostępna jest nowa wersja.',
  update: 'Zaktualizuj',
};

const texts = { en, pl };
export type Language = keyof typeof texts;
const STORAGE_KEY = 'language';

/** The first supported language the browser asks for; English otherwise. */
export function pickLanguage(saved: string | null, preferred: readonly string[]): Language {
  if (saved === 'pl' || saved === 'en') return saved;
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'pl' || base === 'en') return base;
  }
  return 'en';
}

let current: Language = 'en';

export function initLanguage(): Language {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch { /* Storage is blocked: follow the browser. */ }
  current = pickLanguage(saved, navigator.languages);
  applyTexts();
  return current;
}

export function setLanguage(language: Language): void {
  current = language;
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch { /* The choice then lasts until the page is closed. */ }
  applyTexts();
}

export function t(key: TextKey, values: Record<string, string | number> = {}): string {
  return texts[current][key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
}

/** A stored YYYY-MM-DD date in the user's language. */
export function formatDate(date: string): string {
  return new Date(`${date}T00:00`).toLocaleDateString(current, { dateStyle: 'long' });
}

function applyTexts(): void {
  document.documentElement.lang = current;
  document.title = t('title');
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n as TextKey);
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n-label]')) {
    el.setAttribute('aria-label', t(el.dataset.i18nLabel as TextKey));
  }
}

/** Technical issues, grouped into what the user can act on. */
export const issueKeys: Record<Issue, TextKey> = {
  'not-found': 'issueMissing',
  empty: 'issueUnreadable',
  'bad-format': 'issueUnreadable',
  'readings-differ': 'issueUnsure',
  'low-confidence': 'issueUnsure',
  'character-missing': 'issueCharacter',
  'cut-off': 'issueUnsure',
  'odd-digit': 'issueUnsure',
  'row-inferred': 'issueRow',
  'column-inferred': 'issueColumn',
  'formula-mismatch': 'issueFormula',
};
