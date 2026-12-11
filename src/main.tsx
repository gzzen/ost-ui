/**
 * Browser application entrypoint (F0.6).
 *
 * Loads the modular CSS design profile (`./styles/index.css`) before mounting
 * `<App />` in React `StrictMode`.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
