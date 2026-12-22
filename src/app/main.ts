import '@fontsource-variable/bricolage-grotesque/wght.css';
import { registerSW } from 'virtual:pwa-register';
import type { CellResult, ExtractProgress } from '../pipeline/extract.ts';
import { Engine } from './engine.ts';
import { initLanguage, setLanguage, t, type Language, type TextKey } from './i18n.ts';
import { Review } from './review.ts';
import { isoDate } from './review-logic.ts';
import { openCamera, scan } from './scanner.ts';
import { StatusPanel, type PanelStatus } from './status-panel.ts';
import { StillPicture } from './still-picture.ts';
import { deleteResult, listResults, saveResult, type SavedResult } from './store.ts';
import { renderSummary, savedRow } from './summary.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;

const views = ['home', 'scan', 'reading', 'result', 'saved'] as const;
type View = (typeof views)[number];

const engine = new Engine();
const video = $<HTMLVideoElement>('video');
const marks = $<SVGSVGElement>('marks');
const language = $<HTMLSelectElement>('language');

const scanStatus = new StatusPanel($('scan-status'));
const readingStatus = new StatusPanel($('reading-status'));
const scanStill = new StillPicture($('stage'));
const readingStill = new StillPicture($('photo-stage'));
const review = new Review($('cells'), $('result-summary'));

let message: TextKey | null = null;
let formError: TextKey | null = null;
let results: SavedResult[] = [];
let opened: SavedResult | null = null;
let justSaved = false;
let scanning: AbortController | null = null;

function show(view: View): void {
  for (const v of views) $(`view-${v}`).hidden = v !== view;
  document.body.dataset.view = view;
}

/** Texts that depend on state, on top of the fixed ones in the page. */
function renderTexts(): void {
  $('message').hidden = message === null;
  $('message').textContent = message ? t(message) : '';
  $('form-error').hidden = formError === null;
  $('form-error').textContent = formError ? t(formError) : '';
  scanStatus.translate();
  readingStatus.translate();
  review.update();

  $('no-results').hidden = results.length > 0;
  $('saved').hidden = results.length === 0;
  $('saved').replaceChildren(...results.map((result) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.append(...savedRow(result));
    button.addEventListener('click', () => openSaved(result));
    item.append(button);
    return item;
  }));

  $('saved-message').hidden = !justSaved;
  $('saved-message').textContent = justSaved ? t('saved') : '';
  if (opened) renderSummary($('summary'), opened);
  else $('summary').replaceChildren();
}

async function goHome(news: TextKey | null = null): Promise<void> {
  message = news;
  opened = null;
  review.clear();
  show('home');
  scrollTo(0, 0);
  renderTexts();
  try {
    results = await listResults();
  } catch (error) {
    // Scanning works without storage; saving will report the problem.
    console.warn('Saved results are not available', error);
  }
  renderTexts();
}

function showResult(cells: CellResult[]): void {
  message = null;
  formError = null;
  $<HTMLInputElement>('test-date').value = isoDate(new Date());
  review.show(cells);
  renderTexts();
  show('result');
  scrollTo(0, 0);
  $('result-title').focus();
}

async function confirmAndSave(): Promise<void> {
  const date = $<HTMLInputElement>('test-date');
  const confirmed = review.confirm();
  formError = null;
  if (confirmed) {
    if (Object.keys(confirmed.values).length === 0) formError = 'nothingToSave';
    else if (!date.value) {
      formError = 'dateMissing';
      date.focus();
    }
  }
  renderTexts();
  if (!confirmed || formError) return;
  const button = $<HTMLButtonElement>('save');
  button.disabled = true;
  try {
    const saved = await saveResult({ date: date.value, savedAt: new Date().toISOString(), ...confirmed });
    review.clear();
    openSaved(saved, true);
  } catch (error) {
    console.error(error);
    formError = 'saveFailed';
    renderTexts();
  } finally {
    button.disabled = false;
  }
}

function openSaved(result: SavedResult, isNew = false): void {
  opened = result;
  justSaved = isNew;
  // The cells flow in once, on arrival; not again when the language changes.
  $('summary').className = 'arriving';
  renderTexts();
  show('saved');
  scrollTo(0, 0);
  $('summary-title').focus({ preventScroll: true });
}

/** Shows how the reading advances, on the picture and in the message. */
function showProgress(progress: ExtractProgress, still: StillPicture, set: StatusPanel['set']): void {
  still.update(progress);
  if (progress.type === 'located') return;
  const { row, total } = progress;
  set('reading', row / total, () => t('readingRow', { n: row, total }));
}

function setStatus(status: PanelStatus, progress?: number, detail?: () => string): void {
  scanStatus.set(status, progress, detail);
  $('stage').dataset.status = status;
}

/** The camera box takes the shape of the picture, so there are no bars. */
function fitStage(): void {
  const { videoWidth: w, videoHeight: h } = video;
  if (w > 0 && h > 0) $('stage').style.setProperty('--ratio', String(w / h));
}

function drawMarks(points: { x: number; y: number }[]): void {
  const { videoWidth: w, videoHeight: h } = video;
  marks.setAttribute('viewBox', `0 0 ${w} ${h}`);
  marks.replaceChildren(...points.map((p) => {
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', String(p.x * w - w * 0.015));
    dot.setAttribute('cy', String(p.y * h));
    dot.setAttribute('r', String(w * 0.008));
    return dot;
  }));
}

function cameraProblem(error: unknown): TextKey {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError') return 'cameraDenied';
  if (['NotFoundError', 'NotReadableError', 'OverconstrainedError', 'AbortError'].includes(name)) return 'cameraMissing';
  return 'failed';
}

async function startScan(): Promise<void> {
  if (scanning) return;
  if (!navigator.mediaDevices) {
    void goHome(isSecureContext ? 'cameraMissing' : 'cameraInsecure');
    return;
  }
  const run = new AbortController();
  scanning = run;
  scanStatus.clear();
  scanStill.clear();
  setStatus('loading');
  drawMarks([]);
  show('scan');
  let stream: MediaStream | undefined;
  try {
    stream = await openCamera(video);
    // The user may have cancelled while the permission question was open.
    if (run.signal.aborted) return;
    await engine.start();
    if (run.signal.aborted) return;
    setStatus('searching');
    const result = await scan(video, engine, run.signal, {
      onStatus: setStatus,
      onMarks: drawMarks,
      onStill: (picture) => {
        drawMarks([]);
        if (!picture) {
          scanStill.clear();
          return;
        }
        scanStill.show(picture);
        setStatus('locating');
      },
      onProgress: (progress) => showProgress(progress, scanStill, setStatus),
    });
    if (result) showResult(result.cells);
  } catch (error) {
    if (!run.signal.aborted) {
      console.error(error);
      void goHome(cameraProblem(error));
    }
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    if (scanning === run) {
      video.srcObject = null;
      scanStill.clear();
      scanning = null;
    }
  }
}

function stopScan(): void {
  scanning?.abort();
  scanning = null;
  void goHome();
}

async function readPhoto(file: File): Promise<void> {
  message = null;
  const setReading: StatusPanel['set'] = (status, progress, detail) => {
    readingStatus.set(status, progress, detail);
    $('photo-stage').dataset.status = status;
  };
  readingStatus.clear();
  setReading('locating');
  show('reading');
  scrollTo(0, 0);
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(file);
  } catch {
    void goHome('photoUnreadable');
    return;
  }
  readingStill.show(picture);
  try {
    const { tableFound, cells } = await engine.extract(picture, (p) => showProgress(p, readingStill, setReading));
    if (tableFound) showResult(cells);
    else void goHome('notFoundInPhoto');
  } catch (error) {
    console.error(error);
    void goHome('failed');
  } finally {
    readingStill.clear();
  }
}

language.value = initLanguage();
void goHome();

language.addEventListener('change', () => {
  setLanguage(language.value as Language);
  $('summary').className = '';
  renderTexts();
});
$('start').addEventListener('click', () => void startScan());
// Fires at the start and whenever the phone is turned.
video.addEventListener('resize', fitStage);
video.addEventListener('loadedmetadata', fitStage);
$('stop').addEventListener('click', stopScan);
$('discard').addEventListener('click', () => void goHome());
$('result-form').addEventListener('submit', (event) => {
  event.preventDefault();
  void confirmAndSave();
});
for (const id of ['done', 'back']) $(id).addEventListener('click', () => void goHome());
const deleteDialog = $<HTMLDialogElement>('delete-dialog');
$('delete').addEventListener('click', () => {
  deleteDialog.returnValue = '';
  deleteDialog.showModal();
});
deleteDialog.addEventListener('close', () => {
  if (deleteDialog.returnValue !== 'delete' || !opened) return;
  deleteResult(opened.id).then(() => goHome(), (error: unknown) => {
    console.error(error);
    void goHome('failed');
  });
});
for (const input of document.querySelectorAll<HTMLInputElement>('.photo-input')) {
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    // Reset first, so choosing the same file again still triggers a change.
    input.value = '';
    if (file) void readPhoto(file);
  });
}
// Release the camera when the app goes to the background.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && scanning) stopScan();
});

// Updates wait for the user: a reload would lose values not saved yet.
const updateApp = registerSW({ onNeedRefresh: () => { $('update').hidden = false; } });
$('update-now').addEventListener('click', () => {
  if (document.body.dataset.view !== 'result' || confirm(t('updateLoses'))) void updateApp();
});
// An active service worker has all files stored, including Tesseract's.
void navigator.serviceWorker?.ready.then(() => { $('offline').hidden = false; });
