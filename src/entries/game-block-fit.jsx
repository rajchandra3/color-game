import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GameBlockFitPage } from '../pages/GameBlockFitPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GameBlockFitPage />
  </React.StrictMode>
);
