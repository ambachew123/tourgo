import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/auth/AuthContext';
import { DemoDataProvider } from './context/DemoDataContext';
import { LanguageProvider } from './context/LanguageContext';
import App from './App';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <LanguageProvider>
        <DemoDataProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </DemoDataProvider>
      </LanguageProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
