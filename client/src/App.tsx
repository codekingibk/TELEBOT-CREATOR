import type { ReactNode } from "react";
import { Redirect, Route, Switch } from "wouter";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { Shell } from "./components/Shell";
import { Spinner } from "./components/ui";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { TourProvider } from "./context/TourContext";
import { Nib } from "./mascot/Nib";
import { AdminPage } from "./pages/Admin";
import { AssistantPage } from "./pages/Assistant";
import { DashboardPage } from "./pages/Dashboard";
import { LandingPage } from "./pages/Landing";
import { LoginPage } from "./pages/Login";
import { NewBotPage } from "./pages/NewBot";
import { NotFoundPage } from "./pages/NotFound";
import { PrivacyPage } from "./pages/Privacy";
import { ProjectWorkspacePage } from "./pages/ProjectWorkspace";
import { ProjectsPage } from "./pages/Projects";
import { RegisterPage } from "./pages/Register";
import { ShowcasesPage } from "./pages/Showcases";
import { TemplatesPage } from "./pages/Templates";

function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center text-signal-300">
      <Spinner size={28} />
    </div>
  );
}

function Protected({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Redirect to="/login" />;
  if (adminOnly && !user.isAdmin) return <Redirect to="/app" />;
  return <Shell>{children}</Shell>;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <TourProvider>
        <Switch>
          <Route path="/" component={LandingPage} />
          <Route path="/login" component={LoginPage} />
          <Route path="/register" component={RegisterPage} />
          <Route path="/privacy" component={PrivacyPage} />
          <Route path="/templates" component={TemplatesPage} />
          <Route path="/showcases" component={ShowcasesPage} />

          <Route path="/app">
            <Protected>
              <DashboardPage />
            </Protected>
          </Route>
          <Route path="/app/new">
            <Protected>
              <NewBotPage />
            </Protected>
          </Route>
          <Route path="/app/projects">
            <Protected>
              <ProjectsPage />
            </Protected>
          </Route>
          <Route path="/app/projects/:id">
            <Protected>
              <ProjectWorkspacePage />
            </Protected>
          </Route>
          <Route path="/app/assistant">
            <Protected>
              <AssistantPage />
            </Protected>
          </Route>
          <Route path="/app/admin">
            <Protected adminOnly>
              <AdminPage />
            </Protected>
          </Route>
          <Route component={NotFoundPage} />
        </Switch>
        <Nib />
        </TourProvider>
        {import.meta.env.PROD && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </ToastProvider>
    </AuthProvider>
  );
}
