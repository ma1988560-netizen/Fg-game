import { languageReady } from './language';
import ReactDOM from 'react-dom/client';
import App from './App';
import './fonts.css';
import './styles.css';

void languageReady.then(() => { ReactDOM.createRoot(document.getElementById('root')!).render(
  <App />,
); });

import './language.css';

// PWA: register the service worker in production so the game installs and launches like a native app.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* Offline support simply stays unavailable. */ });
  });
}
