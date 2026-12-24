import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Settings as SettingsIcon, Save, Bell, Terminal as TerminalIcon, Database, Crown, Zap } from 'lucide-react';

export default function Settings() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [settings, setSettings] = useState({
    deepseekApiUrl: 'https://api.deepseek.com/v1/chat/completions',
    notifications: true,
    autoStart: false,
    terminalHistory: 100,
    maxProjects: 50,
  });

  const handleSave = () => {
    toast({
      title: 'Settings Saved',
      description: 'Your settings have been updated successfully.',
    });
  };

  return (
    <div className="flex-1 p-4 sm:p-6 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <SettingsIcon className="w-8 h-8 text-primary" />
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            Settings
          </h1>
        </div>

        <div className="space-y-6">
          {!user?.isPremium && (
            <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crown className="h-6 w-6 text-primary" />
                    <CardTitle className="text-2xl">Upgrade to Premium</CardTitle>
                  </div>
                  <Badge variant="default" className="text-lg px-3 py-1">
                    ₦1,000
                  </Badge>
                </div>
                <CardDescription>
                  Unlock unlimited bot creation and premium features
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-start gap-2">
                    <Zap className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-semibold">Unlimited Bots</p>
                      <p className="text-sm text-muted-foreground">
                        Create as many bots as you need
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Zap className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-semibold">Priority Support</p>
                      <p className="text-sm text-muted-foreground">
                        Get help when you need it
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Zap className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-semibold">Advanced Features</p>
                      <p className="text-sm text-muted-foreground">
                        Access premium bot features
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Zap className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-semibold">No Limits</p>
                      <p className="text-sm text-muted-foreground">
                        Build without restrictions
                      </p>
                    </div>
                  </div>
                </div>
                <div className="pt-4 border-t">
                  <p className="text-sm text-muted-foreground mb-3">
                    <strong className="text-foreground">Current plan:</strong> Free ({user?.botCount}/5 bots used)
                  </p>
                  <Button 
                    variant="default" 
                    size="lg" 
                    className="w-full" 
                    onClick={() => window.open('https://t.me/Edwardtech01', '_blank')}
                  >
                    <Crown className="mr-2 h-5 w-5" />
                    Contact Admin to Upgrade for ₦1,000
                  </Button>
                  <p className="text-xs text-center text-muted-foreground mt-2">
                    Contact the administrator to upgrade your account to premium
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {user?.isPremium && (
            <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Crown className="h-6 w-6 text-primary" />
                  <CardTitle className="text-2xl">Premium Account</CardTitle>
                </div>
                <CardDescription>
                  You have unlimited bot creation access
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 text-primary">
                  <Zap className="h-5 w-5" />
                  <p className="font-semibold">Unlimited Bots • Premium Support • Advanced Features</p>
                </div>
              </CardContent>
            </Card>
          )}
          <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-primary mb-6 pb-3 border-b border-primary/20 flex items-center gap-2">
              <i className="fas fa-brain"></i>
              AI Configuration
            </h2>

            <div className="space-y-4">
              <div>
                <Label htmlFor="api-url" className="text-foreground mb-2 block">
                  DeepSeek API URL
                </Label>
                <Input
                  id="api-url"
                  value={settings.deepseekApiUrl}
                  onChange={(e) => setSettings({ ...settings, deepseekApiUrl: e.target.value })}
                  className="font-mono bg-input border-primary/30 focus-visible:border-primary"
                  data-testid="input-api-url"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  The API endpoint used for AI code generation
                </p>
              </div>
            </div>
          </div>

          <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-primary mb-6 pb-3 border-b border-primary/20 flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Notifications & Automation
            </h2>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="notifications" className="text-foreground">
                    Enable Notifications
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Get notified about bot events and system updates
                  </p>
                </div>
                <Switch
                  id="notifications"
                  checked={settings.notifications}
                  onCheckedChange={(checked) => setSettings({ ...settings, notifications: checked })}
                  data-testid="switch-notifications"
                />
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-primary/10">
                <div>
                  <Label htmlFor="auto-restart" className="text-foreground">
                    Auto-restart after AI changes
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Automatically restart bot when AI Assistant applies file changes
                  </p>
                </div>
                <Switch
                  id="auto-restart"
                  checked={settings.autoStart}
                  onCheckedChange={(checked) => setSettings({ ...settings, autoStart: checked })}
                  data-testid="switch-auto-restart"
                />
              </div>
            </div>
          </div>

          <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-primary mb-6 pb-3 border-b border-primary/20 flex items-center gap-2">
              <TerminalIcon className="w-5 h-5" />
              Terminal Settings
            </h2>

            <div className="space-y-4">
              <div>
                <Label htmlFor="terminal-history" className="text-foreground mb-2 block">
                  Terminal History Size
                </Label>
                <Input
                  id="terminal-history"
                  type="number"
                  value={settings.terminalHistory}
                  onChange={(e) => setSettings({ ...settings, terminalHistory: parseInt(e.target.value) })}
                  className="bg-input border-primary/30 focus-visible:border-primary"
                  data-testid="input-terminal-history"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  Maximum number of terminal commands to keep in history
                </p>
              </div>
            </div>
          </div>

          {user?.isAdmin && (
            <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-6">
              <h2 className="text-xl font-semibold text-primary mb-6 pb-3 border-b border-primary/20 flex items-center gap-2">
                <Database className="w-5 h-5" />
                Project Management
              </h2>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="auto-start" className="text-foreground">
                      Auto-start bots on creation
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Automatically start bots after successful generation
                    </p>
                  </div>
                  <Switch
                    id="auto-start"
                    checked={settings.autoStart}
                    onCheckedChange={(checked) => setSettings({ ...settings, autoStart: checked })}
                    data-testid="switch-auto-start"
                  />
                </div>

                <div>
                  <Label htmlFor="max-projects" className="text-foreground mb-2 block">
                    Maximum Projects
                  </Label>
                  <Input
                    id="max-projects"
                    type="number"
                    value={settings.maxProjects}
                    onChange={(e) => setSettings({ ...settings, maxProjects: parseInt(e.target.value) })}
                    className="bg-input border-primary/30 focus-visible:border-primary"
                    data-testid="input-max-projects"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Maximum number of projects you can create
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-4">
            <Button 
              variant="outline" 
              onClick={() => window.location.reload()}
              data-testid="button-reset-settings"
            >
              Reset
            </Button>
            <Button 
              onClick={handleSave}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              data-testid="button-save-settings"
            >
              <Save className="w-4 h-4 mr-2" />
              Save Settings
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}