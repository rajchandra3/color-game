import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { LeaderboardPage } from '../pages/LeaderboardPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LeaderboardPage />
  </React.StrictMode>
);
