import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GameWordSprintPage } from '../pages/GameWordSprintPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GameWordSprintPage />
  </React.StrictMode>
);
