import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GameStackTower3DPage } from '../pages/GameStackTower3DPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GameStackTower3DPage />
  </React.StrictMode>
);
