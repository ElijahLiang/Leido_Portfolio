import { at } from './base.js';
import Home from './home/Home';
import GalleryPage from './gallery/GalleryPage';
import './App.css';

// The router: the tear-off poster pad at /, the plain list at /games (under the base path on GitHub Pages).
export default function App() {
  const path = window.location.pathname.replace(/\/$/, '');
  return path === at('/games') ? <GalleryPage /> : <Home />;
}
