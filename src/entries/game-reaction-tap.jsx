import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GameReactionTapPage } from '../pages/GameReactionTapPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GameReactionTapPage />
  </React.StrictMode>
);
