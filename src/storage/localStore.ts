import AsyncStorage from '@react-native-async-storage/async-storage';
import { MenuItem, QueuedMutation } from '../domain/menu';

/**
 * Persistência local (fonte da verdade na tela).
 * A UI lê e escreve aqui primeiro; rede é sincronização, não pré-requisito.
 * Para listas grandes, troque AsyncStorage por MMKV/SQLite mantendo a interface.
 */
const ITEMS_KEY = 'menu:items:v1';
const QUEUE_KEY = 'menu:queue:v1';

export async function loadItems(): Promise<MenuItem[]> {
  const raw = await AsyncStorage.getItem(ITEMS_KEY);
  return raw ? (JSON.parse(raw) as MenuItem[]) : [];
}

export async function saveItems(items: MenuItem[]): Promise<void> {
  await AsyncStorage.setItem(ITEMS_KEY, JSON.stringify(items));
}

export async function loadQueue(): Promise<QueuedMutation[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  return raw ? (JSON.parse(raw) as QueuedMutation[]) : [];
}

export async function saveQueue(queue: QueuedMutation[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}
