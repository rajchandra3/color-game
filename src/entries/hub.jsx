import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { HubPage } from '../pages/HubPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HubPage />
  </React.StrictMode>
);
