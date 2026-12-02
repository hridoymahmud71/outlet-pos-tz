/** Series colours: theme tokens only, cycled when there are more outlets than colours. */
const SERIES = ['var(--color-primary)', 'var(--color-accent)', 'var(--color-success)', 'var(--color-warning)'] as const;
export const seriesColor = (index: number) => SERIES[index % SERIES.length]!;
