import { useQuery } from '@tanstack/react-query';
import { ActivityLog } from '@shared/schema';
import { formatDistanceToNow, format } from 'date-fns';
import { Zap, Play, Square, AlertTriangle, Info, FileText } from 'lucide-react';

export default function ProjectHistory() {
  const { data: activities, isLoading } = useQuery<ActivityLog[]>({
    queryKey: ['/api/projects/activity'],
  });

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'generation': return Zap;
      case 'start': return Play;
      case 'stop': return Square;
      case 'error': return AlertTriangle;
      case 'info': return Info;
      default: return FileText;
    }
  };

  const getActivityColor = (type: string) => {
    switch (type) {
      case 'generation': return 'text-primary bg-primary/20';
      case 'start': return 'text-status-online bg-status-online/20';
      case 'stop': return 'text-status-stopped bg-status-stopped/20';
      case 'error': return 'text-status-error bg-status-error/20';
      default: return 'text-status-info bg-status-info/20';
    }
  };

  return (
    <div className="flex-1 p-4 sm:p-6 md:p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent mb-8">
          Project History
        </h1>

        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-20 bg-card border-2 border-card-border rounded-lg animate-pulse"></div>
            ))}
          </div>
        ) : activities && activities.length > 0 ? (
          <div className="relative">
            <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gradient-to-b from-primary via-primary/50 to-transparent"></div>

            <div className="space-y-6">
              {activities.map((activity) => {
                const Icon = getActivityIcon(activity.type);
                const colorClass = getActivityColor(activity.type);

                return (
                  <div
                    key={activity.id}
                    className="relative flex gap-6 group"
                    data-testid={`history-item-${activity.id}`}
                  >
                    <div className={`
                      relative z-10 w-16 h-16 rounded-full flex items-center justify-center flex-shrink-0
                      ${colorClass} border-4 border-background group-hover:scale-110 transition-transform
                    `}>
                      <Icon className="w-6 h-6" />
                    </div>

                    <div className="flex-1 bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-6 hover:-translate-y-1 hover:shadow-matrix transition-all">
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold text-foreground text-lg capitalize">
                          {activity.type.replace('-', ' ')}
                        </h3>
                        <div className="text-right">
                          <div className="text-sm text-muted-foreground">
                            {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {format(new Date(activity.timestamp), 'MMM dd, yyyy HH:mm:ss')}
                          </div>
                        </div>
                      </div>

                      <p className="text-foreground">{activity.message}</p>

                      {activity.projectId && (
                        <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 bg-primary/10 border border-primary/20 rounded-full text-xs text-primary">
                          <i className="fas fa-folder"></i>
                          <span className="font-mono">{activity.projectId.slice(0, 12)}...</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="text-center py-20">
            <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
              <FileText className="w-12 h-12 text-primary/50" />
            </div>
            <h3 className="text-2xl font-semibold text-foreground mb-2">No History Yet</h3>
            <p className="text-muted-foreground">Your project activity will appear here</p>
          </div>
        )}
      </div>
    </div>
  );
}
