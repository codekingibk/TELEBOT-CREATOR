import { useQuery } from '@tanstack/react-query';
import { ProjectStats, ActivityLog, RunningBot } from '@shared/schema';
import { formatDistanceToNow } from 'date-fns';
import { Zap, Play, Square, AlertTriangle, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'wouter';
import { useWebSocketContext } from '@/components/WebSocketProvider';
import { useEffect } from 'react';
import { queryClient } from '@/lib/queryClient';

export default function Dashboard() {
  const { subscribe } = useWebSocketContext();
  
  const { data: stats, isLoading: statsLoading } = useQuery<ProjectStats>({
    queryKey: ['/api/projects/stats'],
  });

  const { data: activities, isLoading: activitiesLoading } = useQuery<ActivityLog[]>({
    queryKey: ['/api/projects/activity'],
  });

  const { data: runningBots, isLoading: runningLoading } = useQuery<RunningBot[]>({
    queryKey: ['/api/projects/running'],
  });

  useEffect(() => {
    const unsubscribe = subscribe('*', () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects/activity'] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects/running'] });
    });

    return unsubscribe;
  }, [subscribe]);

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'generation': return Zap;
      case 'start': return Play;
      case 'stop': return Square;
      case 'error': return AlertTriangle;
      default: return Info;
    }
  };

  return (
    <div className="flex-1 p-4 sm:p-6 md:p-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6 md:mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            System Overview
          </h1>
        </div>
        <div className="text-xs sm:text-sm text-muted-foreground">
          Last updated: {new Date().toLocaleTimeString()}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6 mb-8 md:mb-12">
        {statsLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 bg-card border-2 border-card-border rounded-lg animate-pulse"></div>
          ))
        ) : (
          <>
            <div className="bg-gradient-to-br from-card to-card/50 border-2 border-primary/30 p-3 sm:p-4 md:p-6 rounded-lg hover:-translate-y-1 transition-transform shadow-matrix" data-testid="stat-card-total-projects">
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent mb-1 md:mb-2" data-testid="text-total-projects">
                {stats?.totalProjects || 0}
              </div>
              <div className="text-xs sm:text-sm text-card-foreground/80 font-medium">Total Projects</div>
            </div>

            <div className="bg-gradient-to-br from-card to-card/50 border-2 border-primary/30 p-3 sm:p-4 md:p-6 rounded-lg hover:-translate-y-1 transition-transform shadow-matrix" data-testid="stat-card-running-bots">
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent mb-1 md:mb-2" data-testid="text-running-bots">
                {stats?.runningBots || 0}
              </div>
              <div className="text-xs sm:text-sm text-card-foreground/80 font-medium">Running Bots</div>
            </div>

            <div className="bg-gradient-to-br from-card to-card/50 border-2 border-primary/30 p-3 sm:p-4 md:p-6 rounded-lg hover:-translate-y-1 transition-transform shadow-matrix" data-testid="stat-card-total-generations">
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent mb-1 md:mb-2" data-testid="text-total-generations">
                {stats?.totalGenerations || 0}
              </div>
              <div className="text-xs sm:text-sm text-card-foreground/80 font-medium">AI Generations</div>
            </div>

            <div className="bg-gradient-to-br from-card to-card/50 border-2 border-primary/30 p-3 sm:p-4 md:p-6 rounded-lg hover:-translate-y-1 transition-transform shadow-matrix" data-testid="stat-card-success-rate">
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent mb-1 md:mb-2" data-testid="text-success-rate">
                {stats?.successRate || 100}%
              </div>
              <div className="text-xs sm:text-sm text-card-foreground/80 font-medium">Success Rate</div>
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-8">
        <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-4 md:p-6">
          <h2 className="text-lg md:text-xl font-semibold text-primary mb-4 md:mb-6 pb-2 md:pb-3 border-b border-primary/20">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-3 md:gap-4">
            <Link href="/generator">
              <a
                className="bg-primary/5 border-2 border-primary/30 rounded-lg p-6 text-center hover:bg-primary/10 hover:border-primary hover:-translate-y-1 transition-all cursor-pointer group"
                data-testid="quick-action-create-bot"
              >
                <i className="fas fa-robot text-4xl text-primary mb-3 group-hover:animate-pulse"></i>
                <div className="text-sm font-medium text-foreground">Create New Bot</div>
              </a>
            </Link>

            <Link href="/projects">
              <a
                className="bg-primary/5 border-2 border-primary/30 rounded-lg p-6 text-center hover:bg-primary/10 hover:border-primary hover:-translate-y-1 transition-all cursor-pointer group"
                data-testid="quick-action-manage-projects"
              >
                <i className="fas fa-folder-open text-4xl text-primary mb-3 group-hover:animate-pulse"></i>
                <div className="text-sm font-medium text-foreground">Manage Projects</div>
              </a>
            </Link>

            <Link href="/terminal">
              <a
                className="bg-primary/5 border-2 border-primary/30 rounded-lg p-6 text-center hover:bg-primary/10 hover:border-primary hover:-translate-y-1 transition-all cursor-pointer group"
                data-testid="quick-action-open-terminal"
              >
                <i className="fas fa-terminal text-4xl text-primary mb-3 group-hover:animate-pulse"></i>
                <div className="text-sm font-medium text-foreground">Open Terminal</div>
              </a>
            </Link>

            <Link href="/ai-assistant">
              <a
                className="bg-primary/5 border-2 border-primary/30 rounded-lg p-6 text-center hover:bg-primary/10 hover:border-primary hover:-translate-y-1 transition-all cursor-pointer group"
                data-testid="quick-action-ai-assistant"
              >
                <i className="fas fa-comments text-4xl text-primary mb-3 group-hover:animate-pulse"></i>
                <div className="text-sm font-medium text-foreground">AI Assistant</div>
              </a>
            </Link>
          </div>
        </div>

        <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-4 md:p-6">
          <h2 className="text-lg md:text-xl font-semibold text-primary mb-4 md:mb-6 pb-2 md:pb-3 border-b border-primary/20">
            Recent Activity
          </h2>
          <div className="space-y-2 md:space-y-3 max-h-[300px] overflow-y-auto">
            {activitiesLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-16 bg-primary/5 rounded animate-pulse"></div>
              ))
            ) : activities && activities.length > 0 ? (
              activities.map((activity) => {
                const Icon = getActivityIcon(activity.type);
                return (
                  <div
                    key={activity.id}
                    className="flex items-center gap-4 p-3 border-b border-primary/10 last:border-0"
                    data-testid={`activity-${activity.id}`}
                  >
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        {activity.message}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Info className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No recent activity</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-6 lg:col-span-2">
          <h2 className="text-xl font-semibold text-primary mb-6 pb-3 border-b border-primary/20">
            Running Bots
          </h2>
          <div className="space-y-3">
            {runningLoading ? (
              Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-20 bg-primary/5 rounded-lg animate-pulse"></div>
              ))
            ) : runningBots && runningBots.length > 0 ? (
              runningBots.map((bot) => (
                <div
                  key={bot.id}
                  className="flex items-center justify-between p-4 bg-primary/5 border border-primary/20 rounded-lg"
                  data-testid={`running-bot-${bot.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground">
                      <i className="fas fa-robot"></i>
                    </div>
                    <div>
                      <div className="font-medium text-foreground">{bot.name}</div>
                      <div className="text-sm text-muted-foreground">
                        Started {formatDistanceToNow(new Date(bot.startedAt), { addSuffix: true })}
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-status-running/20 text-status-running">
                    <span className="w-1.5 h-1.5 rounded-full bg-status-running animate-pulse"></span>
                    Running
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <i className="fas fa-robot text-6xl mb-4 opacity-20"></i>
                <p>No bots are currently running</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
