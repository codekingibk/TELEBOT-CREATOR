import { useState, useRef, useEffect } from 'react';
import { ChatMessage, PendingFileChange } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Send, Bot, User, Check, X, Trash2, FileCode } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { Card } from '@/components/ui/card';

export default function AIAssistant() {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [projects, setProjects] = useState<any[]>([]);
  const [files, setFiles] = useState<string[]>([]);
  const [showFileSuggestions, setShowFileSuggestions] = useState(false);
  const [fileSuggestions, setFileSuggestions] = useState<string[]>([]);
  const [cursorPosition, setCursorPosition] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // Load user's projects
    fetch('/api/projects')
      .then(res => res.json())
      .then(data => setProjects(data))
      .catch(err => console.error('Failed to load projects:', err));

    // Load conversation history
    fetch('/api/ai/conversation')
      .then(res => res.json())
      .then(data => {
        if (data.messages && data.messages.length > 0) {
          // Convert timestamp strings back to Date objects
          const loadedMessages = data.messages.map((msg: any) => ({
            ...msg,
            timestamp: new Date(msg.timestamp),
          }));
          setMessages(loadedMessages);
        } else {
          // Set default greeting message if no history
          setMessages([
            {
              role: 'assistant',
              content: 'Hello! I\'m your AI assistant. I can help you with:\n\n• Telegram bot development questions\n• Code explanations and debugging\n• Best practices and architecture advice\n• Feature implementation guidance\n\n**Tip:** Select a project below and mention files using @ (e.g., @bot.js) to get context-aware help!\n\nHow can I help you today?',
              timestamp: new Date(),
            },
          ]);
        }
        setIsLoadingHistory(false);
      })
      .catch(err => {
        console.error('Failed to load conversation:', err);
        // Set default greeting message on error
        setMessages([
          {
            role: 'assistant',
            content: 'Hello! I\'m your AI assistant. How can I help you today?',
            timestamp: new Date(),
          },
        ]);
        setIsLoadingHistory(false);
      });
  }, []);

  useEffect(() => {
    if (selectedProject) {
      // Load project files
      fetch(`/api/files/${selectedProject}`)
        .then(res => res.json())
        .then(data => {
          const extractFiles = (node: any, path = ''): string[] => {
            if (node.type === 'file') {
              return [path + node.name];
            }
            if (node.children) {
              return node.children.flatMap((child: any) => 
                extractFiles(child, path + (node.name ? node.name + '/' : ''))
              );
            }
            return [];
          };
          const fileList = extractFiles(data);
          setFiles(fileList);
        })
        .catch(err => console.error('Failed to load files:', err));
    }
  }, [selectedProject]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    const cursorPos = e.target.selectionStart;
    setInput(value);
    setCursorPosition(cursorPos);

    // Check for @ mentions
    const textBeforeCursor = value.substring(0, cursorPos);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');

    if (lastAtIndex !== -1) {
      const searchTerm = textBeforeCursor.substring(lastAtIndex + 1).toLowerCase();
      const filtered = files.filter(f => f.toLowerCase().includes(searchTerm));
      setFileSuggestions(filtered);
      setShowFileSuggestions(filtered.length > 0);
    } else {
      setShowFileSuggestions(false);
    }
  };

  const insertFileMention = (fileName: string) => {
    const textBeforeCursor = input.substring(0, cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');
    const textAfterCursor = input.substring(cursorPosition);

    const newInput = input.substring(0, lastAtIndex) + '@' + fileName + ' ' + textAfterCursor;
    setInput(newInput);
    setShowFileSuggestions(false);

    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isTyping) return;

    const userMessage: ChatMessage = {
      role: 'user',
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    try {
      // This is a placeholder for conversation history, as it was not provided in the original code.
      // In a real application, you would fetch or maintain this history.
      const conversationHistory = messages.map(msg => ({ role: msg.role, content: msg.content }));

      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-AI-Auth-Token': import.meta.env.VITE_AI_CHAT_SECRET || 'telebot-ai-secret-2025',
        },
        body: JSON.stringify({
          message: input,
          projectId: selectedProject,
          messages: conversationHistory,
        }),
      });

      const data = await response.json();

      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: data.response || 'I apologize, but I encountered an error. Please try again.',
        timestamp: new Date(),
        pendingChanges: data.pendingChanges,
      };

      setMessages((prev) => [...prev, assistantMessage]);

      if (data.pendingChanges && data.pendingChanges.length > 0) {
        toast({
          title: 'Code changes proposed',
          description: 'The AI has suggested changes. Review and apply them below.',
        });
      }
    } catch (error) {
      const errorMessage: ChatMessage = {
        role: 'assistant',
        content: 'I\'m having trouble connecting right now. Please try again later.',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const applyChange = async (changeId: string) => {
    if (!selectedProject) {
      toast({
        title: 'No project selected',
        description: 'Please select a project to apply changes.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const response = await fetch('/api/ai/apply-change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ changeId, projectId: selectedProject }),
      });

      const data = await response.json();

      if (response.ok) {
        toast({
          title: 'Changes applied',
          description: `Successfully updated ${data.fileName}`,
        });

        // Update message to mark change as applied
        setMessages((prev) =>
          prev.map((msg) => ({
            ...msg,
            pendingChanges: msg.pendingChanges?.map((change) =>
              change.id === changeId ? { ...change, status: 'applied' as const } : change
            ),
          }))
        );
      } else {
        throw new Error(data.error);
      }
    } catch (error: any) {
      toast({
        title: 'Failed to apply changes',
        description: error.message || 'An error occurred',
        variant: 'destructive',
      });
    }
  };

  const rejectChange = (changeId: string) => {
    setMessages((prev) =>
      prev.map((msg) => ({
        ...msg,
        pendingChanges: msg.pendingChanges?.map((change) =>
          change.id === changeId ? { ...change, status: 'rejected' as const } : change
        ),
      }))
    );

    toast({
      title: 'Change rejected',
      description: 'The proposed change has been discarded.',
    });
  };

  const clearConversation = async () => {
    try {
      await fetch('/api/ai/clear-conversation', {
        method: 'POST',
      });

      setMessages([
        {
          role: 'assistant',
          content: 'Conversation cleared! How can I help you today?',
          timestamp: new Date(),
        },
      ]);

      toast({
        title: 'Conversation cleared',
        description: 'Starting fresh with a new conversation.',
      });
    } catch (error) {
      toast({
        title: 'Failed to clear conversation',
        description: 'An error occurred while clearing the conversation.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden">
      <div className="p-3 sm:p-6 border-b-2 border-primary/30 bg-card/20">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
              <Bot className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                AI Assistant
              </h1>
              <p className="text-sm text-muted-foreground">Powered by DeepSeek R1</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={clearConversation}
            className="border-primary/30"
            data-testid="button-clear-conversation"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Clear Chat
          </Button>
        </div>
        {projects.length > 0 && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 w-full sm:w-auto">
            <label className="text-sm text-muted-foreground whitespace-nowrap">Project Context:</label>
            <select 
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              className="px-3 py-1 rounded bg-background border border-primary/30 text-sm w-full sm:w-auto"
              data-testid="select-project-context"
            >
              <option value="">None</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4 sm:space-y-6">
        {isLoadingHistory ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-4 animate-pulse">
                <Bot className="w-10 h-10 text-primary" />
              </div>
              <p className="text-muted-foreground">Loading conversation...</p>
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={index}
              className={`flex gap-2 sm:gap-4 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              data-testid={`message-${index}`}
            >
              {message.role === 'assistant' && (
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 sm:w-6 sm:h-6 text-primary" />
                </div>
              )}
            <div className="flex-1 max-w-full sm:max-w-2xl">
              <div
                className={`
                  px-3 sm:px-5 py-3 sm:py-4 rounded-lg
                  ${message.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-card/50 border border-primary/20'
                  }
                `}
              >
                <div className="text-sm whitespace-pre-wrap">{message.content}</div>
                <div
                  className={`
                    text-xs mt-2 
                    ${message.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'}
                  `}
                >
                  {formatDistanceToNow(message.timestamp, { addSuffix: true })}
                </div>
              </div>

              {message.pendingChanges && message.pendingChanges.length > 0 && (
                <div className="mt-3 space-y-2">
                  {message.pendingChanges.map((change) => (
                    <Card key={change.id} className="p-4 border-primary/30 bg-card/30">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <FileCode className="w-4 h-4 text-primary" />
                            <span className="text-sm font-semibold text-foreground">
                              {change.fileName}
                            </span>
                            {change.status === 'applied' && (
                              <span className="text-xs px-2 py-0.5 rounded bg-primary/20 text-primary border border-primary/30">
                                Applied
                              </span>
                            )}
                            {change.status === 'rejected' && (
                              <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground border">
                                Rejected
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mb-3">{change.explanation}</p>
                        </div>
                        {change.status === 'pending' && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => applyChange(change.id)}
                              className="bg-primary text-primary-foreground hover:bg-primary/90"
                              data-testid={`button-apply-change-${change.id}`}
                            >
                              <Check className="w-4 h-4 mr-1" />
                              Apply
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => rejectChange(change.id)}
                              className="border-primary/30"
                              data-testid={`button-reject-change-${change.id}`}
                            >
                              <X className="w-4 h-4 mr-1" />
                              Reject
                            </Button>
                          </div>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
            {message.role === 'user' && (
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4 sm:w-6 sm:h-6 text-primary-foreground" />
              </div>
            )}
          </div>
          ))
        )}

        {isTyping && (
          <div className="flex gap-4">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
              <Bot className="w-6 h-6 text-primary" />
            </div>
            <div className="bg-card/50 border border-primary/20 px-5 py-4 rounded-lg">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-primary rounded-full animate-pulse"></span>
                <span className="w-2 h-2 bg-primary rounded-full animate-pulse delay-100" style={{ animationDelay: '0.2s' }}></span>
                <span className="w-2 h-2 bg-primary rounded-full animate-pulse delay-200" style={{ animationDelay: '0.4s' }}></span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={sendMessage} className="p-3 sm:p-6 border-t-2 border-primary/30 bg-card/20">
        <div className="flex gap-2 sm:gap-3">
          <div className="relative flex-1">
            {showFileSuggestions && (
              <div className="absolute bottom-full mb-2 w-full max-h-48 overflow-y-auto bg-card border border-primary/30 rounded-lg shadow-lg z-10">
                {fileSuggestions.map((file, i) => (
                  <button
                    key={i}
                    onClick={() => insertFileMention(file)}
                    className="w-full px-4 py-2 text-left hover:bg-primary/10 text-sm border-b border-primary/10 last:border-b-0"
                  >
                    {file}
                  </button>
                ))}
              </div>
            )}
            <Textarea
              ref={inputRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !showFileSuggestions) {
                  e.preventDefault();
                  sendMessage(e);
                }
              }}
              placeholder={selectedProject ? "Ask me anything... Use @ to mention files" : "Select a project to mention files with @"}
              rows={2}
              className="resize-none bg-input border-primary/30 focus-visible:border-primary"
              disabled={isTyping}
              data-testid="textarea-chat-input"
            />
          </div>
          <Button
            type="submit"
            disabled={!input.trim() || isTyping}
            className="bg-primary text-primary-foreground hover:bg-primary/90 h-auto"
            data-testid="button-send-message"
          >
            <Send className="w-5 h-5" />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Press Enter to send, Shift + Enter for new line
        </p>
      </form>
    </div>
  );
}