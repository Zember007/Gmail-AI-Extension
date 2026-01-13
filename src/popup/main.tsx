
import { createRoot } from 'react-dom/client';
import { PopupApp } from './index';
import '../styles/globals.css';

// Ждем полной загрузки DOM
document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('root');
  if (container) {
    const root = createRoot(container);
    root.render(<PopupApp />);
  } else {
    console.error('Root container not found');
  }
});
