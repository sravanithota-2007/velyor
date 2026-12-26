import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const isSecure =
  typeof window !== 'undefined' &&
  (window.isSecureContext ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1');

if ('serviceWorker' in navigator && isSecure && import.meta.env.PROD) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      registerSW({ immediate: true });
    })
    .catch(() => {
      // Service worker registration optional if unsupported
    });
}

createRoot(document.getElementById('root')!).render(<App />);
