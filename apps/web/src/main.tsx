import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { FailSafe } from './ui/FailSafe.js';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FailSafe>
      <App />
    </FailSafe>
  </StrictMode>,
);
