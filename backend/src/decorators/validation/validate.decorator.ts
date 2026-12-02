import { Request } from 'express';
import createError from 'http-errors';
import * as yup from 'yup';

const run = async (schema: yup.AnySchema, value: unknown) => {
  try {
    return await schema.validate(value, { abortEarly: false, stripUnknown: true });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      throw createError(400, 'Validation error', { errors: error.errors });
    }
    throw error;
  }
};

type Target = 'body' | 'query' | 'params';

const validateDecorator =
  (target: Target, schema: yup.AnySchema) =>
  (_proto: object, _key: string, descriptor: PropertyDescriptor) => {
    const original = descriptor.value;
    descriptor.value = async function (this: unknown, req: Request, ...rest: unknown[]) {
      (req as unknown as Record<Target, unknown>)[target] = await run(schema, req[target]);
      return original.call(this, req, ...rest);
    };
    return descriptor;
  };

/** Validates and cleans req.body (unknown keys are stripped, defaults applied). */
export const ValidateRequest = (schema: yup.AnySchema) => validateDecorator('body', schema);
export const ValidateQuery = (schema: yup.AnySchema) => validateDecorator('query', schema);
export const ValidateParams = (schema: yup.AnySchema) => validateDecorator('params', schema);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Requires an Idempotency-Key header holding a UUID; exposes it as req.idempotencyKey. */
export const RequireIdempotencyKey =
  () => (_proto: object, _key: string, descriptor: PropertyDescriptor) => {
    const original = descriptor.value;
    descriptor.value = async function (this: unknown, req: Request, ...rest: unknown[]) {
      const key = req.header('Idempotency-Key')?.trim();
      if (!key || !UUID_PATTERN.test(key)) {
        throw createError(400, 'Validation error', {
          errors: ['Idempotency-Key header must be a UUID'],
        });
      }
      req.idempotencyKey = key.toLowerCase();
      return original.call(this, req, ...rest);
    };
    return descriptor;
  };
