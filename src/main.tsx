import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { VaultGate } from 'local-vault';
import { App } from './ui/App.tsx';
import { vault } from './vault.ts';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <VaultGate vault={vault}>
      <App />
    </VaultGate>
  </StrictMode>,
);
