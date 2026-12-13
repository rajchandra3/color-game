import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { Game2048Page } from '../pages/Game2048Page.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Game2048Page />
  </React.StrictMode>
);
