import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import ClerkApp from './ClerkApp.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ClerkApp />
  </StrictMode>
);
