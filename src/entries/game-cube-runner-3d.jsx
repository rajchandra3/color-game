import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GameCubeRunner3DPage } from '../pages/GameCubeRunner3DPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GameCubeRunner3DPage />
  </React.StrictMode>
);
