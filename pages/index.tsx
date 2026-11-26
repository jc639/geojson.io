import { StrictMode, Suspense, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/globals.css';
import { UnguidedApp } from 'app/unguided/unguided_app';
import { UIDMap } from 'app/lib/id_mapper';
import { PersistenceContext } from 'app/lib/persistence/context';
import { MemPersistence } from 'app/lib/persistence/memory';
import { createStore, Provider } from 'jotai';
import { QueryClient, QueryClientProvider } from 'react-query';

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } }
});
const store = createStore();

function App() {
  const idMap = useRef(UIDMap.empty());
  const persistence = useRef<MemPersistence>();
  persistence.current ??= new MemPersistence(idMap.current, store);
  return (
    <Suspense fallback={null}>
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <Provider store={store}>
            <PersistenceContext.Provider value={persistence.current}>
              <title>Unguided interests</title>
              <UnguidedApp />
            </PersistenceContext.Provider>
          </Provider>
        </QueryClientProvider>
      </StrictMode>
    </Suspense>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
