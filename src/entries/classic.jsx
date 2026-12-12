import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { ClassicPage } from '../pages/ClassicPage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ClassicPage />
  </React.StrictMode>
);
