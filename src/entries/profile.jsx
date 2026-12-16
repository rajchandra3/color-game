import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/main.css';
import { ProfilePage } from '../pages/ProfilePage.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ProfilePage />
  </React.StrictMode>
);
