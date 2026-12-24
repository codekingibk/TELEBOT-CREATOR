import { Switch, Route, useLocation } from "wouter";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MatrixBackground } from "@/components/MatrixBackground";
import { AppSidebar } from "@/components/AppSidebar";
import { WebSocketProvider } from "@/components/WebSocketProvider";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import Dashboard from "@/pages/Dashboard";
import BotGenerator from "@/pages/BotGenerator";
import Projects from "@/pages/Projects";
import FileManager from "@/pages/FileManager";
import Terminal from "@/pages/Terminal";
import AIAssistant from "@/pages/AIAssistant";
import ProjectHistory from "@/pages/ProjectHistory";
import Settings from "@/pages/Settings";
import Docs from '@/pages/Docs';
import Community from '@/pages/Community';
import Feedback from '@/pages/Feedback';
import Contact from '@/pages/Contact';
import Tools from '@/pages/Tools';
import Products from '@/pages/Products';
import Pinger from '@/pages/Pinger';
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Privacy from "@/pages/Privacy";
import VerifyEmail from "@/pages/VerifyEmail";
import AdminPanel from "@/pages/AdminPanel";
import MaintenancePage from "@/pages/MaintenancePage";
import NotFound from "@/pages/not-found";
import { useEffect, useState } from "react";

function ProtectedRoute({ component: Component }: { component: () => JSX.Element }) {
  const { user, loading } = useAuth();
  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (!loading && !user) {
      setLocation('/login');
    } else if (!loading && user && !user.isVerified && location !== '/verify-account') {
      setLocation('/verify-account');
    }
  }, [user, loading, location, setLocation]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-primary">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (!user.isVerified && location !== '/verify-account') {
    return null;
  }

  return <Component />;
}

function AdminRoute({ component: Component }: { component: () => JSX.Element }) {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!loading && (!user || !user.isAdmin)) {
      setLocation('/');
    }
  }, [user, loading, setLocation]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-primary">Loading...</div>
      </div>
    );
  }

  if (!user || !user.isAdmin) {
    return null;
  }

  return <Component />;
}

function Router() {
  const { user, loading } = useAuth();
  const [location] = useLocation();
  const [maintenanceMode, setMaintenanceMode] = useState<{ enabled: boolean; message?: string } | null>(null);
  const [checkingMaintenance, setCheckingMaintenance] = useState(true);

  useEffect(() => {
    // Check maintenance mode status
    const checkMaintenance = async () => {
      try {
        // Check for bypass parameter
        const urlParams = new URLSearchParams(window.location.search);
        const bypass = urlParams.get('override');

        if (bypass === 'telebot-admin-2025') {
          // Store bypass in sessionStorage
          sessionStorage.setItem('maintenance-bypass', 'true');
          // Remove the parameter from URL without reloading
          window.history.replaceState({}, document.title, window.location.pathname);
        }

        // Check if bypass is already set
        if (sessionStorage.getItem('maintenance-bypass') === 'true') {
          setMaintenanceMode({ enabled: false });
          setCheckingMaintenance(false);
          return;
        }

        const response = await fetch('/api/maintenance/status', {
          credentials: 'include'
        });

        if (response.ok) {
          const data = await response.json();
          setMaintenanceMode(data);
        } else {
          // If fetch fails, assume not in maintenance
          setMaintenanceMode({ enabled: false });
        }
      } catch (error) {
        // If check fails, assume not in maintenance
        setMaintenanceMode({ enabled: false });
      } finally {
        setCheckingMaintenance(false);
      }
    };

    checkMaintenance();
  }, []);

  // Check for maintenance mode override
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const override = params.get('override');

    if (override === 'telebot-admin-2025') {
      fetch(`/api/maintenance/override?override=${override}`)
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            // Remove the override parameter and reload
            params.delete('override');
            const newUrl = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
            window.location.href = newUrl;
          }
        })
        .catch(console.error);
    }
  }, []);

  if (loading || checkingMaintenance) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-primary">Loading...</div>
      </div>
    );
  }

  // Show maintenance page for non-admin users
  if (maintenanceMode?.enabled && (!user || !user.isAdmin)) {
    return <MaintenancePage message={maintenanceMode.message} />;
  }

  if (!user && location !== '/login' && location !== '/register' && location !== '/privacy') {
    return (
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/register" component={Register} />
        <Route path="/privacy" component={Privacy} />
        <Route component={Login} />
      </Switch>
    );
  }

  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/verify-account" component={VerifyEmail} />
      <Route path="/">
        <ProtectedRoute component={Dashboard} />
      </Route>
      <Route path="/generator">
        <ProtectedRoute component={BotGenerator} />
      </Route>
      <Route path="/projects">
        <ProtectedRoute component={Projects} />
      </Route>
      <Route path="/file-manager">
        <ProtectedRoute component={FileManager} />
      </Route>
      <Route path="/terminal">
        <ProtectedRoute component={Terminal} />
      </Route>
      <Route path="/ai-assistant">
        <ProtectedRoute component={AIAssistant} />
      </Route>
      <Route path="/community">
        <ProtectedRoute component={Community} />
      </Route>
      <Route path="/feedback">
        <ProtectedRoute component={Feedback} />
      </Route>
      <Route path="/contact">
        <ProtectedRoute component={Contact} />
      </Route>
      <Route path="/tools">
        <ProtectedRoute component={Tools} />
      </Route>
      <Route path="/products">
        <ProtectedRoute component={Products} />
      </Route>
      <Route path="/pinger">
        <ProtectedRoute component={Pinger} />
      </Route>
      <Route path="/history">
        <ProtectedRoute component={ProjectHistory} />
      </Route>
      <Route path="/settings">
        <ProtectedRoute component={Settings} />
      </Route>
      <Route path="/docs">
        <ProtectedRoute component={Docs} />
      </Route>
      <Route path="/admin">
        <AdminRoute component={AdminPanel} />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function AppContent() {
  const { user } = useAuth();
  const [location] = useLocation();
  const isAuthPage = location === '/login' || location === '/register' || location === '/privacy';

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const style = {
    "--sidebar-width": "280px",
    "--sidebar-width-mobile": "280px",
    "--sidebar-width-icon": "4rem",
  };

  if (isAuthPage) {
    return <Router />;
  }

  return (
    <WebSocketProvider>
      <SidebarProvider style={style as React.CSSProperties}>
        <div className="flex min-h-screen w-full bg-black relative">
          <MatrixBackground />
          {user && <AppSidebar />}
          <div className="flex flex-col flex-1 relative z-10 w-full min-h-screen">
            {user && (
              <header className="flex items-center justify-between p-3 md:p-4 border-b border-primary/20 bg-black/60 backdrop-blur-sm shrink-0 sticky top-0 z-20">
                <SidebarTrigger data-testid="button-sidebar-toggle" className="text-primary" />
                <div className="text-xs md:text-sm text-muted-foreground" data-testid="text-current-time">
                  {new Date().toLocaleTimeString()}
                </div>
              </header>
            )}
            <main className="flex-1 w-full">
              <Router />
            </main>
          </div>
        </div>
      </SidebarProvider>
    </WebSocketProvider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <AppContent />
          <Toaster />
          {import.meta.env.PROD && (
            <>
              <Analytics />
              <SpeedInsights />
            </>
          )}
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}