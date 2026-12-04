/** Series colours: the chart tokens in theme.css, five clearly different hues (light and dark). */
const SERIES = [
  'var(--color-chart-1)',
  'var(--color-chart-2)',
  'var(--color-chart-3)',
  'var(--color-chart-4)',
  'var(--color-chart-5)',
] as const;
export const seriesColor = (index: number) => SERIES[index % SERIES.length]!;
