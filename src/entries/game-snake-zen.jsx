import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GameSnakeZenPage } from '../pages/GameSnakeZenPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GameSnakeZenPage />
  </React.StrictMode>
);
