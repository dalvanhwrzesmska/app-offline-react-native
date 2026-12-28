import { MenuItem, Mutation, QueuedMutation } from '../domain/menu';

export interface SyncApi {
  /** Envia mutações em ordem; servidor deduplica por clientMutationId. */
  push(mutations: QueuedMutation[]): Promise<{ accepted: string[]; conflicts: MenuItem[] }>;
  /** Baixa o estado atual do servidor (fonte da verdade remota). */
  pull(): Promise<MenuItem[]>;
}

export interface SyncState {
  items: MenuItem[];
  queue: QueuedMutation[];
}

/**
 * Motor offline-first:
 * 1. Toda edição grava local e entra na fila (funciona sem rede).
 * 2. Ao reconectar/logar, envia a fila em ordem (FIFO) com idempotency key.
 * 3. Conflito = servidor tem versão maior do mesmo item: servidor vence,
 *    item local é substituído e a mutação sai da fila (sem loop infinito).
 * 4. Depois do push, pull reconcilia o restante.
 */
export class SyncEngine {
  constructor(
    private state: SyncState,
    private readonly api: SyncApi,
    private readonly persist: (s: SyncState) => Promise<void>,
    private readonly newId: () => string = () => Math.random().toString(36).slice(2),
  ) {}

  get items(): MenuItem[] { return this.state.items; }
  get pendingCount(): number { return this.state.queue.length; }

  async applyLocally(mutation: Mutation): Promise<void> {
    if (mutation.type === 'upsert') {
      const i = this.state.items.findIndex((x) => x.id === mutation.item.id);
      if (i >= 0) this.state.items[i] = mutation.item;
      else this.state.items.push(mutation.item);
    } else {
      this.state.items = this.state.items.filter((x) => x.id !== mutation.id);
    }
    this.state.queue.push({
      clientMutationId: this.newId(),
      mutation,
      queuedAt: Date.now(),
      attempts: 0,
    });
    await this.persist(this.state);
  }

  /** Retorna true se sincronizou; false se continua offline (fila preservada). */
  async sync(): Promise<boolean> {
    try {
      if (this.state.queue.length > 0) {
        const { accepted, conflicts } = await this.api.push(this.state.queue);
        const done = new Set(accepted);
        this.state.queue = this.state.queue.filter((q) => !done.has(q.clientMutationId));
        for (const serverItem of conflicts) {
          const i = this.state.items.findIndex((x) => x.id === serverItem.id);
          if (i >= 0) this.state.items[i] = serverItem; // servidor vence
          this.state.queue = this.state.queue.filter(
            (q) => !(q.mutation.type === 'upsert' && q.mutation.item.id === serverItem.id),
          );
        }
      }
      const remote = await this.api.pull();
      const pendingIds = new Set(
        this.state.queue.map((q) => (q.mutation.type === 'upsert' ? q.mutation.item.id : q.mutation.id)),
      );
      // Não sobrescreve item com edição local ainda não enviada.
      this.state.items = remote.map((r) =>
        pendingIds.has(r.id) ? this.state.items.find((x) => x.id === r.id) ?? r : r,
      );
      await this.persist(this.state);
      return true;
    } catch {
      for (const q of this.state.queue) q.attempts += 1;
      await this.persist(this.state);
      return false;
    }
  }
}
