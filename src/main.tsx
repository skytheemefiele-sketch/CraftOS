import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import Hub from './Hub';
import './styles.css';
import './hub.css';
const path=location.pathname;
const studio=path.startsWith('/motion/');
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{studio?<App/>:<Hub/>}</React.StrictMode>);
