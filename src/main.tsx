import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import ClerkApp from './ClerkApp.tsx';
import './index.css';

const incomingPost = new URLSearchParams(window.location.search).get('post');
if (incomingPost && incomingPost.length <= 200) {
  try { window.sessionStorage.setItem('nexora.pending-social-post', incomingPost); } catch { /* Storage can be unavailable in private browsing. */ }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ClerkApp />
  </StrictMode>
);
