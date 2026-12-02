import * as yup from 'yup';

export const loginSchema = yup.object({
  /** Email or username. */
  identifier: yup.string().trim().lowercase().max(254).required(),
  password: yup.string().max(200).required(),
});

export type LoginInput = yup.InferType<typeof loginSchema>;
