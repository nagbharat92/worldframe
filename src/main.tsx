import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './studio/App';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Ranking Lab mount point was not found.');
createRoot(root).render(<StrictMode><App /></StrictMode>);
