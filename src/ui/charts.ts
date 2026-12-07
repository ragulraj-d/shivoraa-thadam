// ═══════════════════════════════════════════════
// CHARTS — Chart.js helpers (clay theme)
// ═══════════════════════════════════════════════
import {
  ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Filler,
  Legend, LinearScale, LineController, LineElement, PointElement, Tooltip
} from 'chart.js';
import { byId } from './dom';

Chart.register(
  LineController, BarController, DoughnutController, LineElement, PointElement, BarElement, ArcElement,
  CategoryScale, LinearScale, Filler, Tooltip, Legend
);

const CHART_FONT = { family: 'Inter, system-ui, sans-serif', size: 11, weight: 600 };
const CHART_TICK = '#8f88ad';
const CHART_GRID = 'rgba(124,92,255,.08)';
const TOOLTIP = {
  backgroundColor: '#2b2550', titleColor: '#ffffff', bodyColor: '#d9d3f5',
  titleFont: { family: 'Plus Jakarta Sans, Inter, sans-serif', size: 12, weight: 700 }, bodyFont: CHART_FONT,
  borderWidth: 0, cornerRadius: 12, padding: 10, displayColors: false
};
export const PALETTE = ['#7c5cff', '#2ec4b6', '#ff7eb6', '#ffb020', '#4d9fff', '#ff5a6e'];

const categoryAxis = (autoSkip = true) => ({
  grid: { display: false }, ticks: { color: CHART_TICK, font: CHART_FONT, autoSkip }, border: { display: false }
});
const valueAxis = () => ({
  grid: { color: CHART_GRID }, ticks: { color: CHART_TICK, font: CHART_FONT, precision: 0 },
  border: { display: false }, beginAtZero: true
});

const charts = new Map<string, Chart>();

export function killChart(id: string): void {
  charts.get(id)?.destroy();
  charts.delete(id);
}

/** Destroy every chart whose canvas is no longer in the document. */
export function pruneCharts(): void {
  for (const [id, ch] of charts) if (!ch.canvas.isConnected) killChart(id);
}

function canvasFor(id: string): HTMLCanvasElement | null {
  const c = byId<HTMLCanvasElement>(id);
  if (!c) killChart(id);
  return c;
}

/** Update an existing chart in place (no re-animation flash on live updates). */
function reuse(id: string, c: HTMLCanvasElement, labels: string[], data: number[]): boolean {
  const ch = charts.get(id);
  if (!ch || ch.canvas !== c) return false;
  ch.data.labels = labels;
  ch.data.datasets[0].data = data;
  ch.update('none');
  return true;
}

function gradient(ctx: CanvasRenderingContext2D, h: number, color: string, a1: string, a2: string): CanvasGradient {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, color + a1);
  g.addColorStop(1, color + a2);
  return g;
}

function context(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return ctx;
}

const keep = (id: string, ch: Chart<'line'> | Chart<'bar'> | Chart<'doughnut'>) => charts.set(id, ch as unknown as Chart);

export function mkLine(id: string, labels: string[], data: number[], color: string): void {
  const c = canvasFor(id); if (!c) return;
  if (reuse(id, c, labels, data)) return;
  killChart(id);
  const ctx = context(c);
  keep(id, new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        data, borderColor: color, borderWidth: 4, fill: true,
        backgroundColor: gradient(ctx, c.clientHeight || 190, color, '55', '00'),
        tension: 0.42, pointBackgroundColor: '#fff', pointBorderColor: color, pointBorderWidth: 3, pointRadius: 5, pointHoverRadius: 7
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: TOOLTIP },
      scales: { x: categoryAxis(), y: valueAxis() }
    }
  }));
}

export function mkBar(id: string, labels: string[], data: number[], color: string, horiz = false): void {
  const c = canvasFor(id); if (!c) return;
  if (reuse(id, c, labels, data)) return;
  killChart(id);
  keep(id, new Chart(context(c), {
    type: 'bar',
    data: { labels, datasets: [{ data, backgroundColor: color, borderRadius: 10, borderSkipped: false, maxBarThickness: 26 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      indexAxis: horiz ? 'y' : 'x',
      plugins: { legend: { display: false }, tooltip: TOOLTIP },
      scales: horiz ? { x: valueAxis(), y: categoryAxis(false) } : { x: categoryAxis(), y: valueAxis() }
    }
  }));
}

export function mkDonut(id: string, labels: string[], data: number[], colors: string[] = PALETTE): void {
  const c = canvasFor(id); if (!c) return;
  if (reuse(id, c, labels, data)) return;
  killChart(id);
  keep(id, new Chart(context(c), {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 4, borderColor: '#f7f4ff', borderRadius: 10, hoverOffset: 6 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '62%',
      plugins: {
        legend: {
          display: true, position: 'right',
          labels: { color: '#5d567f', font: CHART_FONT, padding: 10, boxWidth: 10, boxHeight: 10, usePointStyle: true }
        },
        tooltip: TOOLTIP
      }
    }
  }));
}

export function mkSpark(id: string, data: number[], color: string): void {
  killChart(id);
  const c = byId<HTMLCanvasElement>(id); if (!c) return;
  const ctx = context(c);
  keep(id, new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.map((_, i) => String(i)),
      datasets: [{
        data, borderColor: color, borderWidth: 3, fill: true,
        backgroundColor: gradient(ctx, c.clientHeight || 48, color, '50', '00'), tension: 0.45, pointRadius: 0
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, animation: { duration: 500 },
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales: { x: { display: false }, y: { display: false, beginAtZero: true } }
    }
  }));
}
