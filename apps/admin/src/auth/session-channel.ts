import type { SignOutReason } from '../api/client';

interface Message {
  type: 'logout';
  reason: SignOutReason;
}

/** Prévient les autres onglets (AUTH §5) ; sans BroadcastChannel, les 401, le focus et la pulsation suffisent. */
export function createSessionChannel(name: string) {
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(name);
  return {
    broadcast(reason: SignOutReason): void {
      channel?.postMessage({ type: 'logout', reason } satisfies Message);
    },
    subscribe(listener: (reason: SignOutReason) => void): () => void {
      const handle = (event: MessageEvent<Message>) => {
        if (event.data?.type === 'logout') listener(event.data.reason);
      };
      channel?.addEventListener('message', handle);
      return () => channel?.removeEventListener('message', handle);
    },
    close(): void {
      channel?.close();
    },
  };
}
export type SessionChannel = ReturnType<typeof createSessionChannel>;
