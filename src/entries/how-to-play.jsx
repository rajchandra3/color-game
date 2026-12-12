import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { HowToPlayPage } from '../pages/HowToPlayPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HowToPlayPage />
  </React.StrictMode>
);
