import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { MenuItem } from '../domain/menu';
import { SyncEngine } from '../sync/syncEngine';

/**
 * Tela lê do estado local (instantâneo, funciona offline).
 * FlatList renderiza só o visível; item memoizado evita re-render da lista.
 */
const Row = React.memo(function Row({ item, onToggle }: { item: MenuItem; onToggle: (i: MenuItem) => void }) {
  return (
    <Pressable onPress={() => onToggle(item)}>
      <View>
        <Text>{item.name}</Text>
        <Text>{(item.priceCents / 100).toFixed(2)} · {item.available ? 'disponível' : 'indisponível'}</Text>
      </View>
    </Pressable>
  );
});

export function MenuScreen({ engine }: { engine: SyncEngine }) {
  const [items, setItems] = useState<MenuItem[]>(engine.items);
  const [pending, setPending] = useState(engine.pendingCount);

  const refresh = useCallback(() => {
    setItems([...engine.items]);
    setPending(engine.pendingCount);
  }, [engine]);

  useEffect(() => { engine.sync().then(refresh); }, [engine, refresh]);

  const toggle = useCallback(async (item: MenuItem) => {
    await engine.applyLocally({
      type: 'upsert',
      item: { ...item, available: !item.available, updatedAt: Date.now() },
    });
    refresh();
    engine.sync().then(refresh); // se estiver offline, fica na fila
  }, [engine, refresh]);

  return (
    <View>
      {pending > 0 ? <Text>{pending} alteração(ões) aguardando sincronização</Text> : null}
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => <Row item={item} onToggle={toggle} />}
      />
    </View>
  );
}
