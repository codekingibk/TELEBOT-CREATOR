import { useQuery, useMutation } from '@tanstack/react-query';
import { User } from '@shared/schema';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { formatDistanceToNow } from 'date-fns';
import { Shield, Crown, Trash2, User as UserIcon, AlertTriangle } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useState } from 'react';

function MaintenanceMode() {
  const { toast } = useToast();
  const [customMessage, setCustomMessage] = useState('');

  const { data: maintenanceStatus } = useQuery({
    queryKey: ['/api/admin/maintenance'],
  });

  const toggleMaintenanceMutation = useMutation({
    mutationFn: async ({ enabled, message }: { enabled: boolean; message?: string }) => {
      const response = await apiRequest('POST', '/api/admin/maintenance', { enabled, message });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/maintenance'] });
      toast({
        title: data.enabled ? 'Maintenance mode enabled' : 'Maintenance mode disabled',
        description: data.enabled ? 'Users will see a graphical maintenance page' : 'Site is now accessible to all users',
      });
      // Reload page to update maintenance status
      window.location.reload();
    },
    onError: (error: Error) => {
      toast({
        title: 'Update failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const handleToggle = (enabled: boolean) => {
    const message = customMessage || undefined;
    toggleMaintenanceMutation.mutate({ enabled, message });
  };

  return (
    <Card className={maintenanceStatus?.enabled ? 'border-orange-500 border-2' : ''}>
      <CardHeader>
        <div className="flex items-center gap-2">
          <AlertTriangle className={`h-5 w-5 ${maintenanceStatus?.enabled ? 'text-orange-500 animate-pulse' : 'text-orange-500'}`} />
          <CardTitle>Maintenance Mode</CardTitle>
        </div>
        <CardDescription>
          Display a graphical maintenance page to prevent user access (admins can still access)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
          <div className="space-y-0.5">
            <div className="font-medium">Enable Maintenance Mode</div>
            <div className="text-sm text-muted-foreground">
              {maintenanceStatus?.enabled ? '🔴 Site is in maintenance mode' : '🟢 Site is accessible to users'}
            </div>
          </div>
          <Switch
            checked={maintenanceStatus?.enabled || false}
            onCheckedChange={handleToggle}
            disabled={toggleMaintenanceMutation.isPending}
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Custom Message (Optional)</label>
          <Textarea
            placeholder="We're currently performing scheduled maintenance to improve your experience. Please check back shortly."
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            rows={3}
          />
          <p className="text-xs text-muted-foreground">
            This message will be displayed on the maintenance page. Leave empty to use default message.
          </p>
        </div>

        {maintenanceStatus?.enabled && (
          <div className="p-4 bg-orange-500/10 border-2 border-orange-500/30 rounded-lg space-y-2">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 bg-orange-500 rounded-full animate-pulse"></div>
              <p className="text-sm font-medium text-orange-500">Maintenance Mode Active</p>
            </div>
            <p className="text-sm text-muted-foreground">
              Users will see: "{maintenanceStatus.message}"
            </p>
            <p className="text-xs text-orange-600 font-medium">
              ℹ️ As an admin, you can still access the site normally
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function AdminPanel() {
  const { toast } = useToast();

  const { data: users, isLoading } = useQuery<Omit<User, 'password'>[]>({
    queryKey: ['/api/admin/users'],
  });

  const togglePremiumMutation = useMutation({
    mutationFn: async ({ userId, isPremium }: { userId: string; isPremium: boolean }) => {
      const response = await apiRequest('PATCH', `/api/admin/users/${userId}/premium`, { isPremium });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({
        title: 'User updated',
        description: 'Premium status has been updated successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Update failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const response = await apiRequest('DELETE', `/api/admin/users/${userId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({
        title: 'User deleted',
        description: 'User has been deleted successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Delete failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="text-center">Loading...</div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-3xl font-bold">Admin Panel</h1>
          <p className="text-muted-foreground">Manage users and premium subscriptions</p>
        </div>
      </div>

      <MaintenanceMode />

      <Card>
        <CardHeader>
          <CardTitle>User Management</CardTitle>
          <CardDescription>
            View and manage all registered users
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {users?.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between p-4 border rounded-lg hover-elevate"
                data-testid={`user-card-${user.id}`}
              >
                <div className="flex items-center gap-4">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <UserIcon className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold" data-testid={`text-username-${user.id}`}>
                        {user.username}
                      </span>
                      {user.isAdmin && (
                        <Badge variant="destructive" data-testid={`badge-admin-${user.id}`}>
                          <Shield className="h-3 w-3 mr-1" />
                          Admin
                        </Badge>
                      )}
                      {user.isPremium && (
                        <Badge variant="default" data-testid={`badge-premium-${user.id}`}>
                          <Crown className="h-3 w-3 mr-1" />
                          Premium
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground" data-testid={`text-email-${user.id}`}>
                      {user.email}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Bots: {user.botCount} • Joined {formatDistanceToNow(new Date(user.createdAt))} ago
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!user.isAdmin && (
                    <>
                      <Button
                        size="sm"
                        variant={user.isPremium ? 'outline' : 'default'}
                        onClick={() =>
                          togglePremiumMutation.mutate({
                            userId: user.id,
                            isPremium: !user.isPremium,
                          })
                        }
                        disabled={togglePremiumMutation.isPending}
                        data-testid={`button-toggle-premium-${user.id}`}
                      >
                        <Crown className="h-4 w-4 mr-1" />
                        {user.isPremium ? 'Revoke Premium' : 'Grant Premium'}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          if (confirm(`Are you sure you want to delete ${user.username}?`)) {
                            deleteUserMutation.mutate(user.id);
                          }
                        }}
                        disabled={deleteUserMutation.isPending}
                        data-testid={`button-delete-${user.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}

            {!users || users.length === 0 && (
              <div className="text-center text-muted-foreground py-8">
                No users found
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Premium Plan Details</CardTitle>
          <CardDescription>
            Information about the premium subscription
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Crown className="h-5 w-5 text-primary" />
              <div>
                <p className="font-semibold">Premium Plan</p>
                <p className="text-sm text-muted-foreground">
                  ₦1,000 - Unlimited bot creation
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <UserIcon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="font-semibold">Free Plan</p>
                <p className="text-sm text-muted-foreground">
                  Up to 5 bots
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <CommunityFeedback />
    </div>
  );
}

function CommunityFeedback() {
  const { data: featureRequests } = useQuery({
    queryKey: ['/api/community/feature-requests'],
  });

  const { data: errorReports } = useQuery({
    queryKey: ['/api/community/error-reports'],
  });

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Feature Requests</CardTitle>
          <CardDescription>
            User-submitted feature requests ({featureRequests?.length || 0})
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {featureRequests?.slice(0, 5).map((request: any) => (
              <div key={request.id} className="p-3 border rounded-lg">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-semibold">{request.title}</h4>
                  <Badge variant="outline">{request.votes} votes</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{request.description}</p>
                <p className="text-xs text-muted-foreground mt-2">
                  {formatDistanceToNow(new Date(request.createdAt), { addSuffix: true })}
                </p>
              </div>
            ))}
            {!featureRequests?.length && (
              <p className="text-sm text-muted-foreground text-center py-4">No feature requests yet</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Error Reports</CardTitle>
          <CardDescription>
            User-submitted bug reports ({errorReports?.length || 0})
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {errorReports?.slice(0, 5).map((report: any) => (
              <div key={report.id} className="p-3 border rounded-lg">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-semibold">{report.title}</h4>
                  <Badge variant={report.status === 'resolved' ? 'default' : 'destructive'}>
                    {report.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{report.description}</p>
                {report.errorMessage && (
                  <code className="text-xs bg-muted p-2 rounded block mt-2">{report.errorMessage}</code>
                )}
                <p className="text-xs text-muted-foreground mt-2">
                  {formatDistanceToNow(new Date(report.createdAt), { addSuffix: true })}
                </p>
              </div>
            ))}
            {!errorReports?.length && (
              <p className="text-sm text-muted-foreground text-center py-4">No error reports yet</p>
            )}
          </div>
        </CardContent>
      </Card>
    </>
  );
}