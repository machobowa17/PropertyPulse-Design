import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import { ResultsPage } from './pages/ResultsPage';
import Attribution from './pages/Attribution';
import SavedAreas from './pages/SavedAreas';
import ErrorBoundary from './components/ErrorBoundary';
import DossierHome from './pages/DossierHome';

const Prototype = lazy(() => import('./pages/Prototype'));
const Prototype2 = lazy(() => import('./pages/Prototype2'));
const IconShowcase = lazy(() => import('./pages/IconShowcase'));
const DossierResults = lazy(() => import('./pages/DossierResults'));

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        {/* Dossier = primary experience */}
        <Route path="/" element={<DossierHome />} />
        <Route path="/results" element={<Suspense fallback={null}><DossierResults /></Suspense>} />

        {/* Legacy portal (kept for bookmarks, will be removed) */}
        <Route path="/portal" element={<Home />} />
        <Route path="/portal/results" element={<ResultsPage />} />

        {/* Shared */}
        <Route path="/saved" element={<SavedAreas />} />
        <Route path="/data-attribution" element={<Attribution />} />

        {/* Dev */}
        <Route path="/prototype" element={<Suspense fallback={null}><Prototype /></Suspense>} />
        <Route path="/prototype2" element={<Suspense fallback={null}><Prototype2 /></Suspense>} />
        <Route path="/icons" element={<Suspense fallback={null}><IconShowcase /></Suspense>} />
      </Routes>
    </ErrorBoundary>
  );
}
