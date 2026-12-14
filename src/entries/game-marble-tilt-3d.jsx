import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GameMarbleTilt3DPage } from '../pages/GameMarbleTilt3DPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GameMarbleTilt3DPage />
  </React.StrictMode>
);
