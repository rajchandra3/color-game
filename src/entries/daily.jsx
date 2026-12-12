import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { DailyPage } from '../pages/DailyPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <DailyPage />
  </React.StrictMode>
);
