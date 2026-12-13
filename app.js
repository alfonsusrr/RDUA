import { createComplexity } from './complexity.js';
import { modelRates, suites } from './content.js';
import { createMethod } from './method.js';

const byId = id => document.getElementById(id);
const methodNames = ['Modular RDUA', 'Franka RUA', 'Adaptive Franka RUA'];
const methodColors = ['modular', 'franka', 'adaptive'];
const percent = value => `${value.toFixed(2)}%`;

createComplexity(document.querySelector('.problem-map'));
createMethod(byId('agent'));

const charts = byId('suite-charts');
const displayedSuites = Object.entries(suites);
charts.innerHTML = displayedSuites.map(([level, rows]) => `
  <figure class="suite-chart">
    <figcaption><b>${level}</b><span>${rows.length} ${rows.length === 1 ? 'suite' : 'suites'}</span></figcaption>
    <div class="suite-layout">
      <div class="suite-axis" aria-hidden="true"><span>100%</span><span>75</span><span>50</span><span>25</span><span>0</span></div>
      <div class="chart-viewport" role="region" aria-label="${level} suites" tabindex="0">
        <div class="suite-grid" style="--suite-count:${rows.length}">
          ${rows.map(([name, ...rates], index) => `
            <div class="suite">
              <button class="suite-button" type="button" aria-pressed="false"
                aria-label="${name}. ${rates.map((rate, i) => `${methodNames[i]} ${percent(rate)}`).join(', ')}">
                <span class="suite-bars" aria-hidden="true">
                  ${rates.map((rate, i) => `<i class="bar ${methodColors[i]}${rate === 0 ? ' zero' : ''}"
                    style="--rate:${rate}%;--delay:${index * 35 + i * 18}ms"></i>`).join('')}
                </span>
                <span class="suite-label" aria-hidden="true">${name.slice(0, -3)} <small>${name.slice(-2)}</small></span>
                <span class="suite-tooltip" aria-hidden="true">
                  ${rates.map((rate, i) => `<span><i class="${methodColors[i]}"></i>${methodNames[i]} <b>${percent(rate)}</b></span>`).join('')}
                </span>
              </button>
            </div>`).join('')}
        </div>
      </div>
    </div>
  </figure>`).join('');

charts.addEventListener('click', event => {
  const selected = event.target.closest('.suite-button');
  if (!selected) return;
  const open = selected.getAttribute('aria-pressed') === 'true';
  charts.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
  selected.toggleAttribute('data-dismissed', open);
  selected.setAttribute('aria-pressed', String(!open));
});
document.addEventListener('click', event => {
  if (!charts.contains(event.target)) {
    charts.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
  }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  charts.querySelectorAll('.suite-button:is(:hover, :focus-visible, [aria-pressed="true"])').forEach(button => {
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('data-dismissed', '');
  });
});
charts.querySelectorAll('.suite-button').forEach(button => {
  button.addEventListener('blur', () => button.removeAttribute('data-dismissed'));
  button.addEventListener('pointerleave', () => button.removeAttribute('data-dismissed'));
});

if ('IntersectionObserver' in window) {
  const revealCharts = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      revealCharts.unobserve(entry.target);
    }
  }, { threshold: .18 });
  charts.querySelectorAll('.suite-chart').forEach(chart => revealCharts.observe(chart));
}

byId('suite-table').innerHTML = `
  <table>
    <thead><tr><th scope="col">Difficulty</th><th scope="col">Suite</th>
      ${methodNames.map(name => `<th scope="col">${name}</th>`).join('')}</tr></thead>
    <tbody>${displayedSuites.flatMap(([level, rows]) => rows.map(([name, ...rates]) => `
      <tr><td>${level}</td><th scope="row">${name}</th>${rates.map(rate => `<td>${percent(rate)}</td>`).join('')}</tr>
    `)).join('')}</tbody>
  </table>`;
byId('suite-data').hidden = false;

const modelContext = {
  Medium: 'Adaptive Franka stayed near 30% while Modular RDUA rose to nearly 75%.',
  Easy: 'Both embodiments gained about eight points. Modular RDUA passed all 120 easy evaluations.',
  Overall: 'Across the 20 suites, Modular RDUA gained 21.9 points and Adaptive Franka gained 7.9 points.'
};
const modelLevel = byId('model-level');
const modelContextNote = byId('model-context');
const rateRows = [...document.querySelectorAll('.rate-row')];
modelLevel.hidden = false;

modelLevel.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.getAttribute('aria-pressed') === 'true') return;
  modelLevel.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  const level = button.textContent.trim();

  modelRates[level].forEach(([before, after], index) => {
    const row = rateRows[index];
    const gain = after - before;
    row.style.setProperty('--before', `${before}%`);
    row.style.setProperty('--after', `${after}%`);
    row.style.setProperty('--start', `${Math.min(before, after)}%`);
    row.style.setProperty('--gain', `${Math.abs(gain)}%`);
    row.querySelector('.rate-value b').textContent = `${gain < 0 ? '−' : '+'}${Math.abs(gain).toFixed(1)} pp`;
    row.querySelector('.rate-value span').textContent = `${percent(before)} → ${percent(after)}`;
  });
  modelContextNote.textContent = modelContext[level] ?? '';
  modelContextNote.hidden = !modelContextNote.textContent;
});

const dialog = byId('demo-dialog');
const video = byId('demo-video');
let currentDemo;

video.addEventListener('loadedmetadata', () => {
  if (video.videoHeight) dialog.style.setProperty('--replay-ratio', video.videoWidth / video.videoHeight);
});

document.querySelector('.demo-grid').addEventListener('click', event => {
  const card = event.target.closest('.demo-card');
  if (!card || typeof dialog.showModal !== 'function' || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  currentDemo = card;
  const { layout, suite, instruction } = card.dataset;
  const workspace = card.querySelector('.demo-workspace').textContent;
  const level = card.querySelector('.demo-level').textContent;
  byId('demo-meta').textContent = `${workspace} · ${level} · ${layout}`;
  byId('demo-title').textContent = card.querySelector('h3').textContent;
  byId('demo-instruction').textContent = instruction;
  const poster = card.querySelector('img');
  dialog.style.setProperty('--replay-ratio', poster.naturalHeight ? poster.naturalWidth / poster.naturalHeight : 2);
  video.poster = poster.src;
  video.src = card.href;
  video.setAttribute('aria-label', `MuJoCo replay for ${suite}, ${layout}`);
  dialog.showModal();
  video.play().catch(() => {});
});

dialog.addEventListener('close', () => {
  video.pause();
  video.removeAttribute('src');
  video.load();
  currentDemo?.focus({ preventScroll: true });
});

dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
});

const citation = byId('copy-citation');
if (navigator.clipboard) {
  citation.hidden = false;
  citation.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(byId('bibtex').textContent.trim());
      byId('copy-status').textContent = 'BibTeX copied.';
    } catch {
      byId('copy-status').textContent = 'Could not copy BibTeX.';
    }
  });
}

const heroFilm = byId('hero-poster');
const heroMotion = matchMedia('(prefers-reduced-motion: reduce)');
function updateHeroFilm() {
  if (heroMotion.matches) {
    heroFilm.removeAttribute('src');
    heroFilm.load();
  } else {
    heroFilm.src = 'assets/media/rdua-hero.mp4';
    heroFilm.play().catch(() => {}); // Keep the poster when autoplay is blocked.
  }
}
heroFilm.addEventListener('error', () => {
  if (heroMotion.matches) return;
  const fallback = new Image();
  fallback.alt = heroFilm.getAttribute('aria-label');
  fallback.src = 'assets/media/rdua-film.gif';
  heroMotion.removeEventListener('change', updateHeroFilm);
  heroMotion.addEventListener('change', () => {
    fallback.src = heroMotion.matches ? heroFilm.poster : 'assets/media/rdua-film.gif';
  });
  heroFilm.replaceWith(fallback);
}, { once: true });
heroMotion.addEventListener('change', updateHeroFilm);
updateHeroFilm();
