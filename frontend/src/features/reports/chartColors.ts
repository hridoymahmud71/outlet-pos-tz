/** Series colours: theme tokens only, chosen to look different from each other (primary and accent are two similar slates), cycled when there are more outlets than colours. */
const SERIES = ['var(--color-primary)', 'var(--color-warning)', 'var(--color-success)', 'var(--color-danger)'] as const;
export const seriesColor = (index: number) => SERIES[index % SERIES.length]!;
