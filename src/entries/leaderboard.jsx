import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { GlobalLeaderboardPage } from '../pages/GlobalLeaderboardPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GlobalLeaderboardPage />
  </React.StrictMode>
);
