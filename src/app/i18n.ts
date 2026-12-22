import type { Issue } from '../pipeline/extract.ts';

const en = {
  title: 'Blood count scanner',
  language: 'Language',
  intro: 'Point the camera at the printed table. The picture is taken automatically once the table is found and the phone is held still.',
  startCamera: 'Start scanning',
  takePhoto: 'Take a photo',
  choosePhoto: 'Choose a photo',
  privacy: 'Pictures are processed on this device only. They are never uploaded or stored; only the values you confirm are saved, in this browser.',
  disclaimer: 'The app compares values with the ranges printed by your lab and gives general hints. It does not make a diagnosis and does not replace a doctor.',
  cancel: 'Cancel',
  reading: 'Reading the values',
  readingHint: 'This takes a few seconds.',
  readingRow: 'Row {n} of {total}',
  locating: 'Studying the picture',
  locatingHint: 'Finding the rows and columns.',
  loading: 'Getting ready',
  loadingHint: 'The first time can take a little longer.',
  searching: 'Looking for the table',
  searchingHint: 'Fit the whole table in the picture.',
  tooSmall: 'Move a little closer',
  tooSmallHint: 'The table is there, but the print is too small.',
  holdStill: 'Hold still',
  holdStillHint: 'Table found. The picture is taken automatically.',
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
  delete: 'Delete',
  deleteQuestion: 'Delete this result? This cannot be undone.',
  offlineReady: 'Ready to work offline.',
  updateReady: 'A new version is ready.',
  update: 'Update',
  updateLoses: 'Update now? The values on this screen are not saved yet and will be lost.',
  range: 'Range',
  rangeLow: '{param}, lower limit',
  rangeHigh: '{param}, upper limit',
  rangeDoubtful: 'compare the range with the printout',
  rangeMissing: 'no range, so this value will not be assessed',
  rangeInvalid: 'Enter both limits, the lower one first, or leave both empty.',
  withinRange: 'within range',
  belowRange: 'below range',
  aboveRange: 'above range',
  farBelowRange: 'far below range',
  farAboveRange: 'far above range',
  justBelowRange: 'just below range',
  justAboveRange: 'just above range',
  nearLow: 'within range, close to the lower limit',
  nearHigh: 'within range, close to the upper limit',
  nearCount: 'close to a limit: {n}',
  nearSummary: 'Close to a limit, but still within range: {n}.',
  explain: 'What does {param} mean?',
  sideLow: 'Below the range',
  sideHigh: 'Above the range',
  noRange: 'no range to compare with',
  labRange: 'range {range}',
  outsideCount: 'outside range: {n}',
  notAllAssessed: 'not fully assessed',
  unknownExplained: 'Some values have no reference range, so the app does not judge them. Compare them with the printout.',
  showValues: 'Show values ({n})',
  showOthers: 'Show the other values ({n})',
  whatToDo: 'What you can do',
  withinCount: '{n} of {total} values are within the ranges printed by your lab.',
  missingRanges: 'Values without a range: {n}.',
  verdictOk: 'Everything is within range',
  verdictOkText: '{count} That is a good result.',
  verdictMinor: 'Almost everything is within range',
  verdictMinorText: '{count} What is outside is a detail that often means little.',
  verdictDoctor: 'Some values are outside the range',
  verdictDoctorText: '{count} Talk the others over with your doctor. Outside the range does not have to mean illness.',
  verdictUrgent: 'Contact a doctor today',
  verdictUrgentText: 'At least one value is far outside its range. First check that it matches the printout. If you feel very unwell, call 112.',
  verdictUnknown: 'Not everything could be assessed',
  verdictUnknownText: '{count} The others have no range to compare with.',
  vesselLegend: 'Each cell is one value. The walls are your lab’s limits.',
  severalLow: 'More than one type of blood cell is low at the same time. See a doctor in the next few days, even if each value is only slightly low.',
  readMore: 'Read more about blood counts',
  summaryNote: 'These are general hints based on the lab’s ranges, not a diagnosis. A doctor also considers your symptoms, age, medicines and earlier results. A result within range does not rule out every illness.',
  done: 'Done',
  back: 'Back',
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
  disclaimer: 'Aplikacja porównuje wartości z normami wydrukowanymi przez laboratorium i podaje ogólne wskazówki. Nie stawia diagnozy i nie zastępuje lekarza.',
  cancel: 'Anuluj',
  reading: 'Odczytuję wartości',
  readingHint: 'To potrwa kilka sekund.',
  readingRow: 'Wiersz {n} z {total}',
  locating: 'Przyglądam się zdjęciu',
  locatingHint: 'Szukam wierszy i kolumn tabeli.',
  loading: 'Przygotowuję skaner',
  loadingHint: 'Za pierwszym razem może to potrwać dłużej.',
  searching: 'Szukam tabeli',
  searchingHint: 'Pokaż całą tabelę w kadrze.',
  tooSmall: 'Przybliż telefon',
  tooSmallHint: 'Widzę tabelę, ale druk jest za mały.',
  holdStill: 'Nie ruszaj telefonem',
  holdStillHint: 'Tabela znaleziona. Zdjęcie zrobi się samo.',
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
  delete: 'Usuń',
  deleteQuestion: 'Usunąć ten wynik? Tej operacji nie można cofnąć.',
  offlineReady: 'Aplikacja działa też bez internetu.',
  updateReady: 'Dostępna jest nowa wersja.',
  update: 'Zaktualizuj',
  updateLoses: 'Zaktualizować teraz? Wartości na tym ekranie nie są jeszcze zapisane i przepadną.',
  range: 'Norma',
  rangeLow: '{param}, dolna granica normy',
  rangeHigh: '{param}, górna granica normy',
  rangeDoubtful: 'porównaj normę z wydrukiem',
  rangeMissing: 'bez normy ta wartość nie zostanie oceniona',
  rangeInvalid: 'Podaj obie granice, najpierw dolną, albo zostaw oba pola puste.',
  withinRange: 'w normie',
  belowRange: 'poniżej normy',
  aboveRange: 'powyżej normy',
  farBelowRange: 'dużo poniżej normy',
  farAboveRange: 'dużo powyżej normy',
  justBelowRange: 'tuż poniżej normy',
  justAboveRange: 'tuż powyżej normy',
  nearLow: 'w normie, blisko dolnej granicy',
  nearHigh: 'w normie, blisko górnej granicy',
  nearCount: 'blisko granicy: {n}',
  nearSummary: 'Blisko granicy, ale nadal w normie: {n}.',
  explain: 'Co oznacza {param}?',
  sideLow: 'Poniżej normy',
  sideHigh: 'Powyżej normy',
  noRange: 'brak normy do porównania',
  labRange: 'norma {range}',
  outsideCount: 'poza normą: {n}',
  notAllAssessed: 'nie wszystko oceniono',
  unknownExplained: 'Niektóre wartości nie mają normy, więc aplikacja ich nie ocenia. Porównaj je z wydrukiem.',
  showValues: 'Pokaż wartości ({n})',
  showOthers: 'Pokaż pozostałe wartości ({n})',
  whatToDo: 'Co możesz zrobić',
  withinCount: 'W normach podanych przez laboratorium: {n} z {total} wartości.',
  missingRanges: 'Wartości bez normy: {n}.',
  verdictOk: 'Wszystko w normie',
  verdictOkText: '{count} To dobry wynik.',
  verdictMinor: 'Prawie wszystko w normie',
  verdictMinorText: '{count} Poza normą jest szczegół, który często niewiele znaczy.',
  verdictDoctor: 'Część wartości jest poza normą',
  verdictDoctorText: '{count} Pozostałe omów z lekarzem. Wynik poza normą nie musi oznaczać choroby.',
  verdictUrgent: 'Skontaktuj się dziś z lekarzem',
  verdictUrgentText: 'Co najmniej jedna wartość jest daleko poza normą. Najpierw sprawdź, czy zgadza się z wydrukiem. Jeśli czujesz się bardzo źle, zadzwoń pod 112.',
  verdictUnknown: 'Nie wszystko da się ocenić',
  verdictUnknownText: '{count} Pozostałe nie mają normy do porównania.',
  vesselLegend: 'Każda krwinka to jedna wartość. Ścianki to granice norm laboratorium.',
  severalLow: 'Więcej niż jeden rodzaj krwinek jest jednocześnie poniżej normy. Zgłoś się do lekarza w najbliższych dniach, nawet jeśli każda wartość jest tylko trochę za niska.',
  readMore: 'Więcej o morfologii krwi',
  summaryNote: 'To ogólne wskazówki na podstawie norm laboratorium, a nie diagnoza. Lekarz bierze też pod uwagę objawy, wiek, leki i wcześniejsze wyniki. Wynik w normie nie wyklucza każdej choroby.',
  done: 'Gotowe',
  back: 'Wróć',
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

export const getLanguage = (): Language => current;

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
