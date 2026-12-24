interface StatusBadgeProps {
  status: 'running' | 'stopped';
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span
      className={`
        inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold
        ${status === 'running'
          ? 'bg-status-running/20 text-status-running'
          : 'bg-status-stopped/20 text-status-stopped'
        }
      `}
      data-testid={`status-badge-${status}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${status === 'running' ? 'bg-status-running animate-pulse' : 'bg-status-stopped'}`}></span>
      {status === 'running' ? 'Running' : 'Stopped'}
    </span>
  );
}
