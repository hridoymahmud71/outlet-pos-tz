import { EventEmitter } from 'events';
import { Transaction } from 'sequelize';
import { buildEvent, DomainEvent, EventInput, EventType } from './eventTypes';

export type EventHandler = (event: DomainEvent) => Promise<void> | void;

const ANY = '*';

/**
 * In-process event bus. Publishing never blocks or fails the request: every handler runs
 * on its own, errors are logged and swallowed, so a broken listener cannot undo a sale.
 * Handlers must be idempotent (an event may be delivered twice once a real broker is used).
 */
class EventBus {
  private readonly emitter = new EventEmitter();
  private readonly running = new Set<Promise<void>>();

  /** Subscribe to one event type, or to '*' for all of them. */
  subscribe(type: EventType | typeof ANY, handler: EventHandler) {
    this.emitter.on(type, handler);
  }

  publish(input: EventInput | DomainEvent) {
    const event = 'event_id' in input ? input : buildEvent(input);
    const handlers = [
      ...this.emitter.listeners(event.type),
      ...this.emitter.listeners(ANY),
    ] as EventHandler[];
    for (const handler of handlers) {
      const run: Promise<void> = Promise.resolve()
        .then(() => handler(event))
        .catch((error) => {
          console.error(`Event handler failed for ${event.type}:`, error);
        })
        .finally(() => this.running.delete(run));
      this.running.add(run);
    }
    return event;
  }

  /** Publish once the transaction has committed; a rolled back change publishes nothing. */
  publishAfterCommit(transaction: Transaction, input: EventInput) {
    transaction.afterCommit(() => {
      this.publish(input);
    });
  }

  /** Resolves when every running handler has finished. For tests and graceful shutdown. */
  async idle() {
    while (this.running.size) await Promise.allSettled([...this.running]);
  }
}

export const eventBus = new EventBus();
