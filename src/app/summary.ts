import { assess, isUrgent, type Assessment, type Finding, type Group, type Reading } from '../insights/assess.ts';
import { details } from '../insights/details.ts';
import { insightTexts } from '../insights/texts.ts';
import type { Param } from '../pipeline/params.ts';
import { parseValue } from '../pipeline/validate.ts';
import { formatDate, getLanguage, t, type TextKey } from './i18n.ts';
import type { SavedResult } from './store.ts';

const SVG = 'http://www.w3.org/2000/svg';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className = '', ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function svg(tag: string, attributes: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
}

const isOutside = (r: Reading) => r.level === 'low' || r.level === 'high';

/** Cells drawn after what they are: disc, cell with a nucleus, fragment. */
function drawCell(param: Param, x: number, y: number, className: string): SVGElement {
  const cell = svg('g', { class: `cell ${className}`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });
  if (param === 'WBC') {
    cell.append(svg('circle', { r: 11, class: 'body' }),
      svg('path', { d: 'M-5 2a4 4 0 1 1 5-5a4 4 0 1 1 4 6a4.5 4.5 0 0 1-9-1z', class: 'dimple' }));
  } else if (param.startsWith('P')) {
    cell.append(svg('path', { d: 'M-5-2 0-5.5 5-2.5 4.5 3 0 5-5 3z', class: 'body', 'stroke-linejoin': 'round' }));
  } else {
    cell.append(svg('circle', { r: 8, class: 'body' }), svg('circle', { r: 3.4, class: 'dimple' }));
  }
  return cell;
}

/**
 * All results as cells in a vessel whose walls are the lab's limits. The same
 * facts follow as text, so screen readers skip the drawing.
 */
function vessel(readings: Reading[]): SVGElement {
  const [width, height, half] = [360, 132, 27];
  const center = (x: number) => height / 2 + 7 * Math.sin((x / width) * Math.PI * 2);
  const wall = (offset: number) => Array.from({ length: 37 }, (_, i) => `${i * 10} ${(center(i * 10) + offset).toFixed(1)}`);
  const picture = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'vessel', 'aria-hidden': 'true' });
  picture.append(
    svg('path', { d: `M${wall(-half).join('L')}L${wall(half).reverse().join('L')}Z`, class: 'plasma' }),
    svg('path', { d: `M${wall(-half).join('L')}M${wall(half).join('L')}`, class: 'wall' }),
  );
  const shown = readings.filter((r) => r.position !== null);
  const margin = 8;
  const step = (width - 2 * margin) / Math.max(1, shown.length);
  shown.forEach((r, i) => {
    const x = margin + step * (i + 0.5);
    // Inside, cells keep clear of the walls; outside, clear of the edge.
    const y = isOutside(r) ? (r.level === 'high' ? -1 : 1) * (half + 17) : (0.5 - r.position!) * 2 * (half - 11);
    picture.append(drawCell(r.param, x, center(x) + y, isOutside(r) ? 'out' : r.near ? 'in near' : 'in'));
  });
  return picture;
}

function statusOf(r: Reading): string {
  if (r.level === 'unknown') return t('noRange');
  if (r.near) return t(r.near === 'low' ? 'nearLow' : 'nearHigh');
  if (r.level === 'ok') return t('withinRange');
  // Up to a tenth of the range's width beyond its limit is "just" outside.
  const step = Math.abs(r.position! - (r.level === 'high' ? 1 : 0));
  if (isUrgent(r)) return t(r.level === 'low' ? 'farBelowRange' : 'farAboveRange');
  if (r.range![0] === r.range![1]) return t('aboveRange');
  if (r.level === 'low') return t(step <= 0.1 ? 'justBelowRange' : 'belowRange');
  return t(step <= 0.1 ? 'justAboveRange' : 'aboveRange');
}

let panels = 0;

/** A help button and what it opens: the measurement and both of its sides. */
function explanation(r: Reading): [button: HTMLElement, panel: HTMLElement] {
  const { about, low, high } = details[getLanguage()][r.param];
  const panel = el('div', 'explanation', el('p', '', about));
  panel.id = `explanation-${++panels}`;
  panel.hidden = true;
  for (const [side, text, title] of [['low', low, 'sideLow'], ['high', high, 'sideHigh']] as const) {
    if (text) panel.append(el('h5', r.level === side ? 'yours' : '', t(title)), el('p', '', text.beyond));
  }
  const icon = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  icon.append(svg('path', { d: DISC }), svg('path', { d: QUESTION }));
  const button = el('button', 'explain', icon);
  button.type = 'button';
  button.setAttribute('aria-label', t('explain', { param: r.param }));
  button.setAttribute('aria-controls', panel.id);
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
  });
  return [button, panel];
}

function row(r: Reading): HTMLElement {
  const [button, panel] = explanation(r);
  const item = el('li', `reading${isOutside(r) ? ' out' : ''}${isUrgent(r) ? ' far' : ''}${r.near ? ' near' : ''}`);
  item.append(
    el('span', 'reading-name', el('b', '', r.param), ` ${insightTexts[getLanguage()].params[r.param]}`),
    el('span', 'reading-value', r.value),
    button,
  );
  if (r.range) {
    const track = el('span', `track${parseValue(r.range[0])! > 0 ? '' : ' from-zero'}`);
    track.setAttribute('aria-hidden', 'true');
    const dot = el('i');
    dot.style.insetInlineStart = `${Math.min(97, Math.max(3, 25 + r.position! * 50))}%`;
    track.append(dot);
    item.append(track);
  }
  const range = r.range && (r.range[0] === r.range[1] ? r.range[0] : `${r.range[0]}–${r.range[1]}`);
  item.append(el('span', 'reading-status', statusOf(r)));
  if (range) item.append(el('span', 'reading-range', t('labRange', { range })));
  if (r.near) item.append(el('p', 'near-text', details[getLanguage()][r.param][r.near]!.near));
  item.append(panel);
  return item;
}

function findingBlock(finding: Finding): HTMLElement {
  const text = insightTexts[getLanguage()].findings[finding.key];
  const block = el('div', `finding ${finding.tone}`);
  block.append(el('h4', '', text.title), el('p', '', text.why), el('h5', '', t('whatToDo')),
    el('ul', 'todo', ...text.todo.map((line) => el('li', '', line))));
  if (text.alarm) block.append(el('p', 'alarm', text.alarm));
  return block;
}

function groupSection(group: Group): HTMLElement {
  const text = insightTexts[getLanguage()].groups[group.key];
  const outside = group.readings.filter(isOutside);
  const near = group.readings.filter((r) => r.near);
  const rest = group.readings.filter((r) => !isOutside(r) && !r.near);
  const state = outside.length > 0 ? t('outsideCount', { n: outside.length })
    : group.state !== 'ok' ? t('notAllAssessed')
      : near.length > 0 ? `${t('withinRange')}, ${t('nearCount', { n: near.length })}` : t('withinRange');
  const section = el('section', `group ${group.state}`);
  section.append(el('div', 'group-head', el('h3', '', text.name), el('span', 'state', state)), el('p', 'role', text.role));
  if (outside.length > 0) section.append(el('ul', 'readings', ...outside.map(row)));
  section.append(...group.findings.map(findingBlock));
  if (group.state === 'ok') section.append(el('p', '', text.ok), el('p', 'keep', text.keep));
  if (group.state === 'unknown') section.append(el('p', '', t('unknownExplained')));
  if (near.length > 0) section.append(el('ul', 'readings', ...near.map(row)));
  if (rest.length > 0) {
    const label = outside.length + near.length > 0 ? t('showOthers', { n: rest.length }) : t('showValues', { n: rest.length });
    section.append(el('details', '', el('summary', '', label), el('ul', 'readings', ...rest.map(row))));
  }
  return section;
}

const verdictKeys = {
  ok: 'verdictOk', minor: 'verdictMinor', doctor: 'verdictDoctor', urgent: 'verdictUrgent', unknown: 'verdictUnknown',
} as const satisfies Record<Assessment['verdict'], TextKey>;

const CHECK = 'M7.5 12.5l3 3 6-6.5';
const EXCLAMATION = 'M12 7v6M12 16.6v.1';
const QUESTION = 'M9.2 9.5a2.8 2.8 0 1 1 4.2 2.5c-1 .6-1.4 1-1.4 2M12 17v.1';
const DISC = 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z';
/** Shapes differ as well as colours: disc, ring, triangle, octagon. */
const verdictIcons: Record<Assessment['verdict'], [shape: string, sign: string]> = {
  ok: [DISC, CHECK],
  minor: [DISC, CHECK],
  doctor: ['M12 3 22 20.5H2z', 'M12 9.5v5M12 17.4v.1'],
  urgent: ['M8 2h8l6 6v8l-6 6H8l-6-6V8z', EXCLAMATION],
  unknown: [DISC, QUESTION],
};

/** Contents of one row in the list of saved results. */
export function savedRow(result: SavedResult): Node[] {
  const { verdict } = assess(result.values, result.ranges ?? {});
  const [shape, sign] = verdictIcons[verdict];
  const icon = svg('svg', { viewBox: '0 0 24 24', class: `verdict-icon ${verdict}`, 'aria-hidden': 'true' });
  icon.append(svg('path', { d: shape, class: 'shape' }), svg('path', { d: sign, class: 'sign' }));
  return [icon, el('span', 'saved-text', el('b', '', formatDate(result.date)), el('span', `saved-verdict ${verdict}`, t(verdictKeys[verdict])))];
}

function headline(a: Assessment): [title: string, text: string] {
  const total = a.within + a.outside + a.unknown;
  const count = t('withinCount', { n: a.within, total });
  const missing = a.unknown > 0 && a.verdict !== 'unknown' ? ` ${t('missingRanges', { n: a.unknown })}` : '';
  const near = a.near > 0 && a.verdict !== 'urgent' ? ` ${t('nearSummary', { n: a.near })}` : '';
  const key = verdictKeys[a.verdict];
  return [t(key), `${t(`${key}Text`, { count })}${missing}${near}`];
}

/** Fills the summary screen for one saved result. */
export function renderSummary(target: HTMLElement, result: SavedResult): void {
  const assessment = assess(result.values, result.ranges ?? {});
  const [title, text] = headline(assessment);
  const heading = el('h2', '', title);
  heading.id = 'summary-title';
  heading.tabIndex = -1;
  const hero = el('div', `hero ${assessment.verdict}`,
    el('p', 'date-line', t('resultFrom', { date: formatDate(result.date) })), heading, el('p', 'hero-text', text));
  const inOrder = assessment.groups.flatMap((g) => g.readings);
  if (inOrder.some((r) => r.position !== null)) {
    hero.append(vessel(inOrder), el('p', 'legend', t('vesselLegend')));
  }

  const more = el('a', '', t('readMore'));
  Object.assign(more, { href: insightTexts[getLanguage()].moreUrl, target: '_blank', rel: 'noopener noreferrer' });
  target.replaceChildren(
    hero,
    // An urgent verdict already asks for more than this does.
    ...(assessment.severalLow && assessment.verdict !== 'urgent' ? [el('p', 'message', t('severalLow'))] : []),
    ...assessment.groups.map(groupSection),
    el('p', 'note', t('summaryNote')),
    el('p', 'note', more),
  );
}
