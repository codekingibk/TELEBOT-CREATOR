
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Trash2, Plus, RefreshCw, Globe, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface PingUrl {
  url: string;
  status: 'online' | 'offline' | 'pending';
  lastPinged: string | null;
  responseTime?: number;
}

export default function Pinger() {
  const [newUrl, setNewUrl] = useState('');
  const queryClient = useQueryClient();

  const { data: urls = [], isLoading } = useQuery<PingUrl[]>({
    queryKey: ['/api/pinger/urls'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const addUrlMutation = useMutation({
    mutationFn: async (url: string) => {
      const response = await fetch('/api/pinger/urls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to add URL');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pinger/urls'] });
      setNewUrl('');
    },
  });

  const deleteUrlMutation = useMutation({
    mutationFn: async (index: number) => {
      const response = await fetch(`/api/pinger/urls/${index}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete URL');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pinger/urls'] });
    },
  });

  const handleAddUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (newUrl.trim()) {
      addUrlMutation.mutate(newUrl.trim());
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return 'bg-status-running text-status-running';
      case 'offline':
        return 'bg-destructive text-destructive-foreground';
      case 'pending':
        return 'bg-muted text-muted-foreground';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'online':
        return <span className="w-2 h-2 rounded-full bg-status-running animate-pulse"></span>;
      case 'offline':
        return <span className="w-2 h-2 rounded-full bg-destructive"></span>;
      default:
        return <span className="w-2 h-2 rounded-full bg-muted-foreground animate-pulse"></span>;
    }
  };

  return (
    <div className="flex-1 p-4 sm:p-6 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6 md:mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
              URL Pinger
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Monitor website uptime with automatic pinging every 30 seconds
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['/api/pinger/urls'] })}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Add URL Form */}
        <Card className="p-6 mb-6 bg-card/50 backdrop-blur-sm border-primary/20">
          <form onSubmit={handleAddUrl} className="flex gap-3">
            <Input
              type="url"
              placeholder="Enter URL to monitor (e.g., https://example.com)"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              className="flex-1"
              required
            />
            <Button type="submit" disabled={addUrlMutation.isPending}>
              <Plus className="w-4 h-4 mr-2" />
              Add URL
            </Button>
          </form>
        </Card>

        {/* Statistics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="p-4 bg-gradient-to-br from-card to-card/50 border-primary/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Globe className="w-5 h-5 text-primary" />
              </div>
              <div>
                <div className="text-2xl font-bold text-primary">{urls.length}</div>
                <div className="text-xs text-muted-foreground">Total URLs</div>
              </div>
            </div>
          </Card>

          <Card className="p-4 bg-gradient-to-br from-card to-card/50 border-primary/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-status-running/10 flex items-center justify-center">
                <span className="w-3 h-3 rounded-full bg-status-running animate-pulse"></span>
              </div>
              <div>
                <div className="text-2xl font-bold text-status-running">
                  {urls.filter((u) => u.status === 'online').length}
                </div>
                <div className="text-xs text-muted-foreground">Online</div>
              </div>
            </div>
          </Card>

          <Card className="p-4 bg-gradient-to-br from-card to-card/50 border-primary/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
                <span className="w-3 h-3 rounded-full bg-destructive"></span>
              </div>
              <div>
                <div className="text-2xl font-bold text-destructive">
                  {urls.filter((u) => u.status === 'offline').length}
                </div>
                <div className="text-xs text-muted-foreground">Offline</div>
              </div>
            </div>
          </Card>

          <Card className="p-4 bg-gradient-to-br from-card to-card/50 border-primary/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Clock className="w-5 h-5 text-primary" />
              </div>
              <div>
                <div className="text-2xl font-bold text-primary">30s</div>
                <div className="text-xs text-muted-foreground">Ping Interval</div>
              </div>
            </div>
          </Card>
        </div>

        {/* URL List */}
        <Card className="p-6 bg-card/50 backdrop-blur-sm border-primary/20">
          <h2 className="text-xl font-semibold text-primary mb-4">Monitored URLs</h2>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-20 bg-primary/5 rounded-lg animate-pulse"></div>
              ))}
            </div>
          ) : urls.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Globe className="w-16 h-16 mx-auto mb-4 opacity-20" />
              <p>No URLs being monitored yet</p>
              <p className="text-sm mt-2">Add a URL above to start monitoring</p>
            </div>
          ) : (
            <div className="space-y-3">
              {urls.map((urlData, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-4 bg-primary/5 border border-primary/20 rounded-lg hover:bg-primary/10 transition-colors"
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {getStatusIcon(urlData.status)}
                      <Badge variant="outline" className={getStatusColor(urlData.status)}>
                        {urlData.status}
                      </Badge>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-foreground truncate">
                        {urlData.url}
                      </div>
                      {urlData.lastPinged && (
                        <div className="text-xs text-muted-foreground flex items-center gap-2">
                          <Clock className="w-3 h-3" />
                          Last checked {formatDistanceToNow(new Date(urlData.lastPinged), { addSuffix: true })}
                          {urlData.responseTime && (
                            <span className="ml-2">• {urlData.responseTime}ms</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteUrlMutation.mutate(index)}
                    disabled={deleteUrlMutation.isPending}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
