import { useLocation } from 'wouter';
import { Link } from 'wouter';
import {
  LayoutDashboard,
  Zap,
  Folder,
  FileCode,
  Terminal as TerminalIcon,
  MessageSquare,
  History,
  Settings,
  Shield,
  LogOut,
  Crown,
  User,
  BookOpen,
  Trophy,
  Phone,
  ShoppingCart
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  SidebarHeader,
  SidebarGroupLabel,
  SidebarTrigger
} from '@/components/ui/sidebar';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';

import { Users } from 'lucide-react';

const navItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/generator', label: 'Bot Generator', icon: Zap },
  { path: '/projects', label: 'Projects', icon: Folder },
  { path: '/file-manager', label: 'File Manager', icon: FileCode },
  { path: '/terminal', label: 'Terminal', icon: TerminalIcon },
  { path: '/ai-assistant', label: 'AI Assistant', icon: MessageSquare },
  // Updated Community item to use Trophy icon and removed href
  { path: '/community', label: 'Community', icon: Trophy },
  // Added Feedback item
  { path: '/feedback', label: 'Feedback', icon: MessageSquare },
  { path: '/contact', label: 'Contact', icon: Phone },
  { path: '/history', label: 'Project History', icon: History },
  { path: '/settings', label: 'Settings', icon: Settings },
  { path: '/tools', label: 'Tools', icon: Zap }, // Added Tools menu item
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { toast } = useToast();

  const handleLogout = async () => {
    try {
      await logout();
      toast({
        title: 'Logged out',
        description: 'You have been logged out successfully.',
      });
    } catch (error) {
      toast({
        title: 'Logout failed',
        description: 'Failed to logout. Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Sidebar>
      <SidebarHeader className="p-6 border-b-2 border-sidebar-border">
        <div className="text-xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent flex items-center justify-center gap-2">
          <i className="fas fa-robot text-primary"></i>
          TELEBOT CREATOR
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs text-sidebar-foreground/60">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location === item.path;

                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      className="border-l-4 transition-all data-[active=true]:bg-primary/15 data-[active=true]:border-primary data-[active=true]:font-semibold data-[active=true]:text-primary"
                      data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <Link href={item.path}>
                        <Icon className="w-5 h-5" />
                        <span className="text-sm">{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {user?.isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs text-sidebar-foreground/60">
              Administration
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={location === '/admin'}
                    className="border-l-4 transition-all data-[active=true]:bg-destructive/15 data-[active=true]:border-destructive data-[active=true]:font-semibold data-[active=true]:text-destructive"
                    data-testid="nav-admin-panel"
                  >
                    <Link href="/admin">
                      <Shield className="w-5 h-5" />
                      <span className="text-sm">Admin Panel</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs text-sidebar-foreground/60">
            Docs
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location === '/docs'} className="border-l-4 transition-all data-[active=true]:bg-primary/15 data-[active=true]:border-primary data-[active=true]:font-semibold data-[active=true]:text-primary">
                  <Link href="/docs">
                    <BookOpen className="w-5 h-5" />
                    <span>Documentation</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {/* Products section added here */}
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs text-sidebar-foreground/60">
            Products
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link href="/products" className="flex items-center gap-2">
                    <ShoppingCart className="w-4 h-4" />
                    <span>Products</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link href="/pinger" className="flex items-center gap-2">
                    <i className="fas fa-heartbeat w-4 h-4"></i>
                    <span>Pinger</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-sidebar-border/30 space-y-3">
        {user && (
          <div className="p-3 bg-sidebar-accent/50 rounded-lg space-y-2">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
                <User className="h-4 w-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-sidebar-foreground truncate" data-testid="text-current-user">
                  {user.username}
                </p>
                <div className="flex items-center gap-1">
                  {user.isPremium ? (
                    <Badge variant="default" className="text-xs px-1.5 py-0" data-testid="badge-premium">
                      <Crown className="h-3 w-3 mr-0.5" />
                      Premium
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs px-1.5 py-0" data-testid="badge-free">
                      Free ({user.botCount}/5)
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={handleLogout}
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-sm">
          <div className="w-2 h-2 rounded-full bg-status-online animate-pulse shadow-glow" data-testid="status-indicator-online"></div>
          <span className="text-sidebar-foreground/80" data-testid="text-system-status">System Online</span>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}