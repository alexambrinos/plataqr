import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';
import { AuthProvider } from './auth';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { RequesterPage } from './pages/RequesterPage';
import { RequesteePage } from './pages/RequesteePage';
import { PitchPage } from './pages/PitchPage';
import './index.css';

const rootRoute = createRootRoute({
  component: () => (
    <AuthProvider>
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
          <Outlet />
        </main>
      </div>
    </AuthProvider>
  ),
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
});

const requesterRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/requests/$id',
  validateSearch: (search: Record<string, unknown>): { projector?: boolean } => ({
    projector:
      search.projector === true || search.projector === 'true' || search.projector === '1'
        ? true
        : undefined,
  }),
  component: RequesterPage,
});

const requesteeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/pay/$id',
  component: RequesteePage,
});

const pitchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/pitch',
  component: PitchPage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  requesterRoute,
  requesteeRoute,
  pitchRoute,
]);

const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
