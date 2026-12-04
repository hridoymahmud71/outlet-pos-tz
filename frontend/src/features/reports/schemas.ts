import { z } from 'zod';

export const DASHBOARD_RANGES = [7, 14, 30] as const;
export type DashboardDays = (typeof DASHBOARD_RANGES)[number];

/** The range in the address bar: the last N days, 14 when missing or invalid. */
export const dashboardSearchSchema = z.object({
  days: z.coerce
    .number()
    .refine((value): value is DashboardDays => (DASHBOARD_RANGES as readonly number[]).includes(value))
    .optional()
    .catch(undefined),
});
export type DashboardSearch = z.infer<typeof dashboardSearchSchema>;
export const DEFAULT_DAYS: DashboardDays = 14;
