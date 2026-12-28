# App React Native offline-first (cardápio)

Exemplo de arquitetura offline-first que uso em apps React Native em produção: o app funciona sem rede, salva tudo localmente e sincroniza quando a conexão volta — sem perder edição e sem duplicar no servidor.

## O problema

Num restaurante, o Wi-Fi cai no meio do serviço e o dono precisa marcar um item como indisponível agora. App que depende de rede para cada toque trava, perde a edição ou mostra estado velho. E quando a rede volta, reenviar sem cuidado duplica ou sobrescreve alteração de outro aparelho.

## A solução

1. **Local primeiro**: a tela lê e escreve no armazenamento local (AsyncStorage neste exemplo; MMKV/SQLite para listas grandes). Rede é sincronização, não pré-requisito.
2. **Fila de mutações**: toda edição entra numa fila persistida, em ordem (FIFO), com `clientMutationId` — chave de idempotência para o servidor deduplicar reenvios.
3. **Sync ao reconectar/logar**: envia a fila, limpa as aceitas e depois faz pull para reconciliar com o servidor (fonte da verdade remota).
4. **Conflito por versão**: cada item tem `version` do servidor. Se outro aparelho alterou antes, o servidor vence, o item local é substituído e a mutação sai da fila — sem loop de retry infinito.
5. **Offline de verdade**: falha de rede preserva a fila e conta tentativas; nada se perde ao fechar o app.
6. **Performance de lista**: `FlatList` renderiza só o visível, linhas memoizadas (`React.memo`) e `keyExtractor` estável evitam re-render da lista inteira — validado em aparelho fraco, não só no emulador.

## Arquitetura

```
src/domain/menu.ts        tipos: MenuItem (com version), Mutation, QueuedMutation
src/storage/localStore.ts persistência local de itens + fila
src/sync/syncEngine.ts    motor: applyLocally, sync (push/pull), conflitos
src/screens/MenuScreen.tsx tela que lê do local e dispara sync
tests/syncEngine.test.ts  testes do motor (Jest, sem emulador)
```

O motor de sincronização não depende de React Native — é TypeScript puro e testável em Node. A tela é uma casca fina sobre ele.

## Como rodar os testes

```bash
npm install
npm test
```

Para rodar o app, copie `src/` para um projeto React Native CLI/Expo Bare e ligue `SyncEngine` à sua API implementando `SyncApi` (`push`/`pull`).

## Decisões e trade-offs

- **Servidor vence em conflito**: simples e previsível para cardápio; para edição colaborativa, avaliar merge por campo.
- **Fila FIFO com idempotência**: ordem preservada e reenvio seguro (at-least-once).
- **Pull não sobrescreve edição pendente**: item com mutação na fila mantém o estado local até o servidor aceitar.

## Autor

Dalvan Hoffmann Wrzesmska — Desenvolvedor Full-Stack Sênior · [LinkedIn](https://linkedin.com/in/dalvanhw) · [freelacode.com.br](https://freelacode.com.br)

Licença MIT.
