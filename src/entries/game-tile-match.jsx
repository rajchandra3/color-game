import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GameTileMatchPage } from '../pages/GameTileMatchPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GameTileMatchPage />
  </React.StrictMode>
);
