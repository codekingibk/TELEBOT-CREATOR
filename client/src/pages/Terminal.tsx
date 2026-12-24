import { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Project } from '@shared/schema';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Trash2, Shield } from 'lucide-react';
import { useWebSocketContext } from '@/components/WebSocketProvider';
import { useAuth } from '@/contexts/AuthContext';

interface TerminalLine {
  type: 'command' | 'output' | 'error';
  content: string;
  timestamp: Date;
}

export default function Terminal() {
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [command, setCommand] = useState('');
  const [history, setHistory] = useState<TerminalLine[]>([
    { 
      type: 'output', 
      content: 'TELEBOT CREATOR Terminal v1.0', 
      timestamp: new Date() 
    },
    { 
      type: 'output', 
      content: 'Select a project to start executing commands...', 
      timestamp: new Date() 
    },
  ]);
  const terminalRef = useRef<HTMLDivElement>(null);
  const { subscribe } = useWebSocketContext();
  const { user } = useAuth();

  const { data: projects } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
  });

  useEffect(() => {
    const unsubscribe = subscribe('terminal-output', (data) => {
      if (!selectedProject || data.projectId === selectedProject || data.projectId === 'global') {
        setHistory((prev) => [
          ...prev,
          {
            type: 'output',
            content: data.output,
            timestamp: new Date(),
          },
        ]);
      }
    });

    return unsubscribe;
  }, [subscribe, selectedProject]);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [history]);

  const executeCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;

    // Security check: only admins can use global terminal
    if (selectedProject === 'global' && !user?.isAdmin) {
      setHistory((prev) => [
        ...prev,
        {
          type: 'error',
          content: '⚠️ Access Denied: Global terminal is restricted to administrators only. Please select a project.',
          timestamp: new Date(),
        },
      ]);
      setCommand('');
      return;
    }

    const newLine: TerminalLine = {
      type: 'command',
      content: command,
      timestamp: new Date(),
    };

    setHistory((prev) => [...prev, newLine]);
    setCommand('');

    try {
      const response = await fetch('/api/terminal/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProject,
          command,
        }),
      });

      const data = await response.json();
      
      setHistory((prev) => [
        ...prev,
        {
          type: response.ok ? 'output' : 'error',
          content: data.output || data.error || 'Command executed',
          timestamp: new Date(),
        },
      ]);
    } catch (error) {
      setHistory((prev) => [
        ...prev,
        {
          type: 'error',
          content: 'Failed to execute command',
          timestamp: new Date(),
        },
      ]);
    }
  };

  const clearTerminal = () => {
    setHistory([
      { 
        type: 'output', 
        content: 'Terminal cleared', 
        timestamp: new Date() 
      },
    ]);
  };

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between p-4 md:p-6 border-b-2 border-primary/30 bg-card/20 gap-3 md:gap-0">
        <div className="flex items-center gap-3">
          <i className="fas fa-terminal text-xl md:text-2xl text-primary"></i>
          <h1 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            Terminal
          </h1>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 md:gap-4 w-full md:w-auto">
          <Select value={selectedProject || undefined} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-full sm:w-[250px] bg-input border-primary/30" data-testid="select-terminal-project">
              <SelectValue placeholder="Select project..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="global">
                <div className="flex items-center gap-2">
                  Global (No Project)
                  {user?.isAdmin && <Shield className="w-3 h-3 text-destructive" />}
                </div>
              </SelectItem>
              {projects?.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={clearTerminal}
            data-testid="button-clear-terminal"
            className="w-full sm:w-auto"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Clear
          </Button>
        </div>
      </div>

      <div 
        ref={terminalRef}
        className="flex-1 bg-black p-6 overflow-y-auto font-mono text-sm"
      >
        {history.map((line, index) => (
          <div
            key={index}
            className={`mb-2 ${
              line.type === 'command'
                ? 'text-primary font-semibold'
                : line.type === 'error'
                ? 'text-destructive'
                : 'text-primary/80'
            }`}
            data-testid={`terminal-line-${index}`}
          >
            {line.type === 'command' && (
              <span className="text-primary mr-2">
                {selectedProject ? `${selectedProject.slice(0, 8)}` : 'global'}@telebot:~$
              </span>
            )}
            <span className="whitespace-pre-wrap">{line.content}</span>
          </div>
        ))}
      </div>

      <form onSubmit={executeCommand} className="p-3 md:p-6 border-t-2 border-primary/30 bg-card/20">
        <div className="flex items-center gap-2 md:gap-3">
          <span className="text-primary font-mono text-xs md:text-sm flex-shrink-0">
            {selectedProject ? `${selectedProject.slice(0, 8)}` : 'global'}@telebot:~$
          </span>
          <Input
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Enter command..."
            className="flex-1 bg-black border-primary/30 text-primary font-mono text-xs md:text-sm focus-visible:border-primary"
            autoFocus
            data-testid="input-terminal-command"
            disabled={selectedProject === 'global' && !user?.isAdmin}
          />
          <Button 
            type="submit" 
            className="bg-primary text-primary-foreground hover:bg-primary/90 flex-shrink-0"
            data-testid="button-execute-command"
            disabled={selectedProject === 'global' && !user?.isAdmin}
          >
            <i className="fas fa-play mr-1 md:mr-2 text-xs md:text-sm"></i>
            <span className="hidden sm:inline">Execute</span>
          </Button>
        </div>
        {selectedProject === 'global' && !user?.isAdmin && (
          <p className="text-xs text-destructive mt-2 flex items-center gap-1">
            <Shield className="w-3 h-3" />
            Global terminal access is restricted to administrators
          </p>
        )}
      </form>
    </div>
  );
}
