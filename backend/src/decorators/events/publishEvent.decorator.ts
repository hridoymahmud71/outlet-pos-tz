import { Request, Response } from 'express';
import { eventBus } from '../../events/eventBus';
import { EventInput } from '../../events/eventTypes';

type Builder = (
  req: Request,
  result: any // eslint-disable-line @typescript-eslint/no-explicit-any
) => EventInput | EventInput[] | null | Promise<EventInput | EventInput[] | null>;

/**
 * Publishes an event after the endpoint succeeded (so the service has committed).
 * The builder receives the request and the data the endpoint sent back. Put it last,
 * closest to the method, so auth and validation run first and failures publish nothing.
 */
export const PublishEvent =
  (build: Builder) => (_proto: object, _key: string, descriptor: PropertyDescriptor) => {
    const original = descriptor.value;
    descriptor.value = async function (
      this: unknown,
      req: Request,
      res: Response,
      ...rest: unknown[]
    ) {
      const result = await original.call(this, req, res, ...rest);
      try {
        const built = await build(req, res.locals.data);
        for (const input of [built ?? []].flat()) eventBus.publish(input);
      } catch (error) {
        console.error('Could not publish event:', error);
      }
      return result;
    };
    return descriptor;
  };
