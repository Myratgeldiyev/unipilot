import 'expo-sqlite/localStorage/install';

import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import type { PropsWithChildren } from 'react';

const ONE_WEEK = 1000 * 60 * 60 * 24 * 7;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Cached data stays usable offline for a week; refetch in the background when online.
      gcTime: ONE_WEEK,
      staleTime: 1000 * 30,
      retry: 1,
    },
  },
});

const persister = createSyncStoragePersister({
  storage: globalThis.localStorage,
  key: 'unipilot.queryCache',
});

export function QueryProvider({ children }: PropsWithChildren) {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: ONE_WEEK }}>
      {children}
    </PersistQueryClientProvider>
  );
}

/** Drop every cached row, in memory and on disk. Called on sign-out. */
export function clearQueryCache() {
  queryClient.clear();
  persister.removeClient();
}
