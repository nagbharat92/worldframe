import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RankingLab } from './labs/ranking/RankingLab';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Ranking Lab mount point was not found.');
createRoot(root).render(<StrictMode><RankingLab /></StrictMode>);
