import { SyncEngine, SyncApi } from '../src/sync/syncEngine';
import { MenuItem } from '../src/domain/menu';

const item = (id: string, version = 1, available = true): MenuItem =>
  ({ id, name: id, priceCents: 1000, available, version, updatedAt: 0 });

function makeEngine(api: SyncApi) {
  let n = 0;
  return new SyncEngine({ items: [item('a')], queue: [] }, api, async () => {}, () => `m${++n}`);
}

describe('SyncEngine offline-first', () => {
  it('edição offline grava local e enfileira', async () => {
    const engine = makeEngine({ push: async () => ({ accepted: [], conflicts: [] }), pull: async () => [] });
    await engine.applyLocally({ type: 'upsert', item: item('a', 1, false) });
    expect(engine.items[0].available).toBe(false);
    expect(engine.pendingCount).toBe(1);
  });

  it('sync envia fila e limpa aceitas', async () => {
    const engine = makeEngine({
      push: async (qs) => ({ accepted: qs.map((q) => q.clientMutationId), conflicts: [] }),
      pull: async () => [item('a', 2, false)],
    });
    await engine.applyLocally({ type: 'upsert', item: item('a', 1, false) });
    expect(await engine.sync()).toBe(true);
    expect(engine.pendingCount).toBe(0);
    expect(engine.items[0].version).toBe(2);
  });

  it('offline preserva fila e conta tentativas', async () => {
    const engine = makeEngine({
      push: async () => { throw new Error('sem rede'); },
      pull: async () => [],
    });
    await engine.applyLocally({ type: 'upsert', item: item('a', 1, false) });
    expect(await engine.sync()).toBe(false);
    expect(engine.pendingCount).toBe(1);
  });

  it('conflito: servidor vence e mutação sai da fila', async () => {
    const engine = makeEngine({
      push: async () => ({ accepted: [], conflicts: [item('a', 5, true)] }),
      pull: async () => [item('a', 5, true)],
    });
    await engine.applyLocally({ type: 'upsert', item: item('a', 1, false) });
    await engine.sync();
    expect(engine.items[0].version).toBe(5);
    expect(engine.items[0].available).toBe(true);
    expect(engine.pendingCount).toBe(0);
  });
});
