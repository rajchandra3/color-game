import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GameWorldCricketLeaguePage } from '../pages/GameWorldCricketLeaguePage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GameWorldCricketLeaguePage />
  </React.StrictMode>
);
