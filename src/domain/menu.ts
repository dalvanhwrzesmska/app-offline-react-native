export interface MenuItem {
  id: string;
  name: string;
  priceCents: number;
  available: boolean;
  /** Versão do servidor; base da detecção de conflito. */
  version: number;
  updatedAt: number;
}

export type Mutation =
  | { type: 'upsert'; item: MenuItem }
  | { type: 'delete'; id: string; version: number };

export interface QueuedMutation {
  /** Idempotency key: o servidor deduplica reenvios. */
  clientMutationId: string;
  mutation: Mutation;
  queuedAt: number;
  attempts: number;
}
