import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GameMemoryPulsePage } from '../pages/GameMemoryPulsePage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GameMemoryPulsePage />
  </React.StrictMode>
);
