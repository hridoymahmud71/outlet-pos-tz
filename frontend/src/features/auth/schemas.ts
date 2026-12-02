import { z } from 'zod';

export const loginSearchSchema = z.object({ redirect: z.string().optional() });

export const loginFormSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username'),
  password: z.string().min(1, 'Enter your password'),
});
export type LoginFormValues = z.infer<typeof loginFormSchema>;

/** Only same-site paths: never follow a redirect to another origin. */
export const safeRedirect = (value?: string) =>
  value && value.startsWith('/') && !value.startsWith('//') ? value : undefined;
