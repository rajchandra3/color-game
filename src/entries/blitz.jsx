import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { BlitzPage } from '../pages/BlitzPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BlitzPage />
  </React.StrictMode>
);
