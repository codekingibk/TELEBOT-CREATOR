import { useQuery, useMutation } from '@tanstack/react-query';
import { Project } from '@shared/schema';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { formatDistanceToNow } from 'date-fns';
import { Trash2, Play, Square, FileText, Settings } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Link } from 'wouter';
import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';

export default function Projects() {
  const { toast } = useToast();
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [settingsForm, setSettingsForm] = useState({
    token: '',
    ownerId: '',
    features: [] as string[],
  });
  
  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
  });

  const startMutation = useMutation({
    mutationFn: (projectId: string) => apiRequest('POST', `/api/projects/${projectId}/start`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects/running'] });
      toast({ title: 'Success', description: 'Bot started successfully' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to start bot', variant: 'destructive' });
    },
  });

  const stopMutation = useMutation({
    mutationFn: (projectId: string) => apiRequest('POST', `/api/projects/${projectId}/stop`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects/running'] });
      toast({ title: 'Success', description: 'Bot stopped successfully' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to stop bot', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (projectId: string) => apiRequest('DELETE', `/api/projects/${projectId}`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      toast({ title: 'Success', description: 'Project deleted successfully' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete project', variant: 'destructive' });
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: ({ projectId, settings }: { projectId: string; settings: any }) =>
      apiRequest('PATCH', `/api/projects/${projectId}/settings`, settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      toast({ title: 'Success', description: 'Bot settings updated successfully' });
      setSettingsDialogOpen(false);
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update bot settings', variant: 'destructive' });
    },
  });

  const openSettingsDialog = (project: Project) => {
    setSelectedProject(project);
    setSettingsForm({
      token: project.token,
      ownerId: project.ownerId,
      features: project.features || [],
    });
    setSettingsDialogOpen(true);
  };

  const saveSettings = () => {
    if (!selectedProject) return;
    updateSettingsMutation.mutate({
      projectId: selectedProject.id,
      settings: settingsForm,
    });
  };

  const toggleFeature = (feature: string) => {
    setSettingsForm((prev) => ({
      ...prev,
      features: prev.features.includes(feature)
        ? prev.features.filter((f) => f !== feature)
        : [...prev.features, feature],
    }));
  };

  return (
    <div className="flex-1 p-4 sm:p-6 md:p-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 md:gap-4 mb-6 md:mb-8">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
          Projects
        </h1>
        <Link href="/generator">
          <Button className="bg-primary text-primary-foreground hover:bg-primary/90 w-full sm:w-auto" data-testid="button-create-new-project">
            <i className="fas fa-plus mr-2"></i>
            Create New Bot
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-64 bg-card border-2 border-card-border rounded-lg animate-pulse"></div>
          ))}
        </div>
      ) : projects && projects.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {projects.map((project) => (
            <div
              key={project.id}
              className="bg-card/50 backdrop-blur-sm border-2 border-primary/30 rounded-lg p-4 md:p-6 hover:-translate-y-1 hover:shadow-matrix transition-all group"
              data-testid={`project-card-${project.id}`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center border-2 border-primary/30">
                    <i className="fas fa-robot text-primary text-xl"></i>
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground text-lg">{project.name}</h3>
                    <p className="text-sm text-muted-foreground font-mono">@{project.username}</p>
                  </div>
                </div>
                <StatusBadge status={project.status as 'running' | 'stopped'} />
              </div>

              <p className="text-sm text-muted-foreground mb-4 line-clamp-3">
                {project.description}
              </p>

              <div className="flex flex-wrap gap-2 mb-4">
                {project.features?.slice(0, 3).map((feature) => (
                  <span key={feature} className="px-2 py-1 bg-primary/10 text-primary text-xs rounded border border-primary/20">
                    {feature}
                  </span>
                ))}
                {project.features && project.features.length > 3 && (
                  <span className="px-2 py-1 bg-primary/10 text-primary text-xs rounded border border-primary/20">
                    +{project.features.length - 3} more
                  </span>
                )}
              </div>

              <div className="text-xs text-muted-foreground mb-4">
                Created {formatDistanceToNow(new Date(project.createdAt), { addSuffix: true })}
              </div>

              <div className="flex gap-2">
                {project.status === 'running' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => stopMutation.mutate(project.id)}
                    disabled={stopMutation.isPending}
                    className="flex-1"
                    data-testid={`button-stop-${project.id}`}
                  >
                    <Square className="w-3 h-3 mr-1" />
                    Stop
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => startMutation.mutate(project.id)}
                    disabled={startMutation.isPending}
                    className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                    data-testid={`button-start-${project.id}`}
                  >
                    <Play className="w-3 h-3 mr-1" />
                    Start
                  </Button>
                )}
                
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openSettingsDialog(project)}
                  title="Edit Settings"
                  data-testid={`button-settings-${project.id}`}
                >
                  <Settings className="w-3 h-3" />
                </Button>

                <Link href={`/file-manager?project=${project.id}`}>
                  <Button
                    size="sm"
                    variant="outline"
                    title="View Files"
                    data-testid={`button-view-files-${project.id}`}
                  >
                    <FileText className="w-3 h-3" />
                  </Button>
                </Link>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (confirm('Are you sure you want to delete this project?')) {
                      deleteMutation.mutate(project.id);
                    }
                  }}
                  disabled={deleteMutation.isPending}
                  title="Delete Project"
                  data-testid={`button-delete-${project.id}`}
                >
                  <Trash2 className="w-3 h-3 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
            <i className="fas fa-robot text-5xl text-primary/50"></i>
          </div>
          <h3 className="text-2xl font-semibold text-foreground mb-2">No Projects Yet</h3>
          <p className="text-muted-foreground mb-6">Create your first Telegram bot to get started</p>
          <Link href="/generator">
            <Button className="bg-primary text-primary-foreground hover:bg-primary/90" data-testid="button-create-first-bot">
              <i className="fas fa-plus mr-2"></i>
              Create First Bot
            </Button>
          </Link>
        </div>
      )}

      <Dialog open={settingsDialogOpen} onOpenChange={setSettingsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Bot Settings</DialogTitle>
            <DialogDescription>
              Update your bot configuration. Changes will be applied to the config.js file.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="token">Bot Token</Label>
              <Input
                id="token"
                value={settingsForm.token}
                onChange={(e) => setSettingsForm({ ...settingsForm, token: e.target.value })}
                placeholder="Enter bot token from @BotFather"
                className="mt-1"
                data-testid="input-bot-token"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Get this from @BotFather on Telegram
              </p>
            </div>

            <div>
              <Label htmlFor="ownerId">Owner ID</Label>
              <Input
                id="ownerId"
                value={settingsForm.ownerId}
                onChange={(e) => setSettingsForm({ ...settingsForm, ownerId: e.target.value })}
                placeholder="Your Telegram user ID"
                className="mt-1"
                data-testid="input-owner-id"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Your Telegram user ID for admin access
              </p>
            </div>

            <div>
              <Label>Features</Label>
              <div className="space-y-2 mt-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="logging"
                    checked={settingsForm.features.includes('logging')}
                    onCheckedChange={() => toggleFeature('logging')}
                    data-testid="checkbox-logging"
                  />
                  <label htmlFor="logging" className="text-sm cursor-pointer">
                    Advanced Logging
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="admin-commands"
                    checked={settingsForm.features.includes('admin-commands')}
                    onCheckedChange={() => toggleFeature('admin-commands')}
                    data-testid="checkbox-admin-commands"
                  />
                  <label htmlFor="admin-commands" className="text-sm cursor-pointer">
                    Admin Commands
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="user-sessions"
                    checked={settingsForm.features.includes('user-sessions')}
                    onCheckedChange={() => toggleFeature('user-sessions')}
                    data-testid="checkbox-user-sessions"
                  />
                  <label htmlFor="user-sessions" className="text-sm cursor-pointer">
                    User Sessions
                  </label>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSettingsDialogOpen(false)}
              data-testid="button-cancel-settings"
            >
              Cancel
            </Button>
            <Button
              onClick={saveSettings}
              disabled={updateSettingsMutation.isPending}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              data-testid="button-save-settings"
            >
              {updateSettingsMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
