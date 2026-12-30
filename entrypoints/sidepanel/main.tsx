import React from 'react';
import ReactDOM from 'react-dom/client';
import '../../src/styles/studio.css';
import { SidePanelApp } from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SidePanelApp />
  </React.StrictMode>,
);
