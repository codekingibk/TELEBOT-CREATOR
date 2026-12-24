import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import type { Tool } from '@shared/schema';
import {
  Zap,
  Crown,
  Loader2,
  Play,
  Clock,
  CheckCircle,
  XCircle,
  ExternalLink,
} from 'lucide-react';

export default function Tools() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedTool, setSelectedTool] = useState<Tool | null>(null);
  const [toolInput, setToolInput] = useState<Record<string, any>>({});
  const [executionResult, setExecutionResult] = useState<any>(null);

  // Fetch all tools
  const { data: tools, isLoading } = useQuery<Tool[]>({
    queryKey: ['/api/tools'],
  });

  // Fetch execution history
  const { data: history } = useQuery({
    queryKey: ['/api/tools/history'],
    select: (data: any[]) => data.slice(0, 10), // Show last 10 executions
  });

  // Execute tool mutation
  const executeMutation = useMutation({
    mutationFn: async ({ toolId, input }: { toolId: string; input: any }) => {
      const res = await fetch(`/api/tools/${toolId}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(input),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || error.message || 'Execution failed');
      }

      return res.json();
    },
    onSuccess: (data) => {
      setExecutionResult(data.output);
      queryClient.invalidateQueries({ queryKey: ['/api/tools/history'] });
      toast({
        title: 'Success',
        description: 'Tool executed successfully',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const handleExecuteTool = () => {
    if (!selectedTool) return;

    // Validate required fields
    const schema = selectedTool.inputSchema as any;
    const required = schema.required || [];

    for (const field of required) {
      if (!toolInput[field]) {
        toast({
          title: 'Validation Error',
          description: `${field} is required`,
          variant: 'destructive',
        });
        return;
      }
    }

    executeMutation.mutate({
      toolId: selectedTool.id,
      input: toolInput,
    });
  };

  const handleToolClick = (tool: Tool) => {
    // Check premium access
    if (tool.tier === 'premium' && !user?.isPremium) {
      toast({
        title: 'Premium Required',
        description: 'This tool requires a premium subscription',
        variant: 'destructive',
      });
      return;
    }

    setSelectedTool(tool);
    setToolInput({});
    setExecutionResult(null);
  };

  const closeDialog = () => {
    setSelectedTool(null);
    setToolInput({});
    setExecutionResult(null);
  };

  const renderInputField = (fieldName: string, fieldSchema: any) => {
    const value = toolInput[fieldName] || '';

    return (
      <div key={fieldName} className="space-y-2">
        <label className="text-sm font-medium capitalize">
          {fieldName}
          {fieldSchema.description && (
            <span className="text-muted-foreground ml-2 font-normal">
              ({fieldSchema.description})
            </span>
          )}
        </label>
        {fieldSchema.type === 'string' && fieldSchema.description?.toLowerCase().includes('url') ? (
          <Input
            data-testid={`input-${fieldName}`}
            type="url"
            placeholder={`Enter ${fieldName}...`}
            value={value}
            onChange={(e) => setToolInput({ ...toolInput, [fieldName]: e.target.value })}
          />
        ) : fieldSchema.type === 'number' ? (
          <Input
            data-testid={`input-${fieldName}`}
            type="number"
            placeholder={`Enter ${fieldName}...`}
            value={value}
            min={fieldSchema.minimum}
            max={fieldSchema.maximum}
            onChange={(e) => setToolInput({ ...toolInput, [fieldName]: parseFloat(e.target.value) })}
          />
        ) : (
          <Input
            data-testid={`input-${fieldName}`}
            placeholder={`Enter ${fieldName}...`}
            value={value}
            onChange={(e) => setToolInput({ ...toolInput, [fieldName]: e.target.value })}
          />
        )}
      </div>
    );
  };

  const renderResult = () => {
    if (!executionResult) return null;

    if (typeof executionResult === 'string') {
      return <p className="text-sm">{executionResult}</p>;
    }

    return (
      <div className="space-y-2">
        {Object.entries(executionResult).map(([key, value]) => (
          <div key={key} className="space-y-1">
            <label className="text-sm font-medium capitalize">{key.replace(/([A-Z])/g, ' $1')}</label>
            {typeof value === 'string' && (value.startsWith('http://') || value.startsWith('https://')) ? (
              <a
                href={value as string}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-primary hover:underline"
                data-testid={`link-result-${key}`}
              >
                Open Link <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <pre className="p-2 bg-muted rounded text-xs overflow-x-auto" data-testid={`text-result-${key}`}>
                {JSON.stringify(value, null, 2)}
              </pre>
            )}
          </div>
        ))}
      </div>
    );
  };

  const freeTools = tools?.filter(t => t.tier === 'free') || [];
  const premiumTools = tools?.filter(t => t.tier === 'premium') || [];

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-y-auto h-full">
      <div className="flex items-center gap-3">
        <Zap className="h-6 md:h-8 w-6 md:w-8 text-primary" />
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-page-title">Tools</h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Powerful utilities extracted from premium bot tools
          </p>
        </div>
      </div>

      <Tabs defaultValue="all" className="w-full">
        <TabsList data-testid="tabs-tool-filter">
          <TabsTrigger value="all" data-testid="tab-all-tools">All Tools</TabsTrigger>
          <TabsTrigger value="free" data-testid="tab-free-tools">Free ({freeTools.length})</TabsTrigger>
          <TabsTrigger value="premium" data-testid="tab-premium-tools">
            Premium ({premiumTools.length})
          </TabsTrigger>
          <TabsTrigger value="history" data-testid="tab-history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-4 mt-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <>
              {freeTools.length > 0 && (
                <div>
                  <h2 className="text-xl font-semibold mb-4">Free Tools</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {freeTools.map((tool) => (
                      <Card
                        key={tool.id}
                        className="cursor-pointer hover-elevate transition-all"
                        onClick={() => handleToolClick(tool)}
                        data-testid={`card-tool-${tool.slug}`}
                      >
                        <CardHeader>
                          <CardTitle className="flex items-center justify-between">
                            <span className="text-base">{tool.name}</span>
                            <Badge variant="secondary" data-testid={`badge-tier-${tool.slug}`}>Free</Badge>
                          </CardTitle>
                          <CardDescription className="text-sm">{tool.description}</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <p className="text-xs text-muted-foreground">
                            Category: {tool.category} • Limit: {tool.rateLimit}/hour
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {premiumTools.length > 0 && (
                <div className="mt-8">
                  <div className="flex items-center gap-2 mb-4">
                    <h2 className="text-xl font-semibold">Premium Tools</h2>
                    <Badge variant="default">
                      <Crown className="h-3 w-3 mr-1" />
                      Premium Only
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {premiumTools.map((tool) => (
                      <Card
                        key={tool.id}
                        className={`cursor-pointer hover-elevate transition-all ${
                          !user?.isPremium ? 'opacity-60' : ''
                        }`}
                        onClick={() => handleToolClick(tool)}
                        data-testid={`card-tool-${tool.slug}`}
                      >
                        <CardHeader>
                          <CardTitle className="flex items-center justify-between">
                            <span className="text-base">{tool.name}</span>
                            <Badge data-testid={`badge-tier-${tool.slug}`}>
                              <Crown className="h-3 w-3 mr-1" />
                              Premium
                            </Badge>
                          </CardTitle>
                          <CardDescription className="text-sm">{tool.description}</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <p className="text-xs text-muted-foreground">
                            Category: {tool.category} • Limit: {tool.rateLimit}/hour
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="free" className="space-y-4 mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {freeTools.map((tool) => (
              <Card
                key={tool.id}
                className="cursor-pointer hover-elevate transition-all"
                onClick={() => handleToolClick(tool)}
                data-testid={`card-tool-${tool.slug}`}
              >
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="text-base">{tool.name}</span>
                    <Badge variant="secondary" data-testid={`badge-tier-${tool.slug}`}>Free</Badge>
                  </CardTitle>
                  <CardDescription className="text-sm">{tool.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground">
                    Category: {tool.category} • Limit: {tool.rateLimit}/hour
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="premium" className="space-y-4 mt-6">
          {!user?.isPremium && (
            <Card className="border-primary bg-primary/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Crown className="h-5 w-5 text-primary" />
                  Upgrade to Premium
                </CardTitle>
                <CardDescription>
                  Unlock all premium tools with advanced features and higher rate limits
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button data-testid="button-upgrade-premium">
                  <Crown className="h-4 w-4 mr-2" />
                  Upgrade Now
                </Button>
              </CardContent>
            </Card>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {premiumTools.map((tool) => (
              <Card
                key={tool.id}
                className={`cursor-pointer hover-elevate transition-all ${
                  !user?.isPremium ? 'opacity-60' : ''
                }`}
                onClick={() => handleToolClick(tool)}
                data-testid={`card-tool-${tool.slug}`}
              >
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="text-base">{tool.name}</span>
                    <Badge data-testid={`badge-tier-${tool.slug}`}>
                      <Crown className="h-3 w-3 mr-1" />
                      Premium
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-sm">{tool.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground">
                    Category: {tool.category} • Limit: {tool.rateLimit}/hour
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="history" className="space-y-4 mt-6">
          <h2 className="text-xl font-semibold">Execution History</h2>
          {history && history.length > 0 ? (
            <div className="space-y-2">
              {history.map((execution: any) => (
                <Card key={execution.id} data-testid={`card-execution-${execution.id}`}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {execution.status === 'success' ? (
                          <CheckCircle className="h-5 w-5 text-green-500" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-500" />
                        )}
                        <div>
                          <p className="font-medium">Tool ID: {execution.toolId}</p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(execution.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="h-4 w-4" />
                        {execution.duration}ms
                      </div>
                    </div>
                    {execution.error && (
                      <p className="mt-2 text-sm text-red-500">{execution.error}</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                No execution history yet. Try using some tools!
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Tool Execution Dialog */}
      <Dialog open={!!selectedTool} onOpenChange={closeDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto" data-testid="dialog-tool-execution">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedTool?.name}
              {selectedTool?.tier === 'premium' && (
                <Badge>
                  <Crown className="h-3 w-3 mr-1" />
                  Premium
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>{selectedTool?.description}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {selectedTool && (
              <>
                <div className="space-y-4">
                  <h3 className="font-semibold">Input Parameters</h3>
                  {Object.entries((selectedTool.inputSchema as any).properties || {}).map(
                    ([fieldName, fieldSchema]) => renderInputField(fieldName, fieldSchema as any)
                  )}
                </div>

                {executionResult && (
                  <div className="space-y-2 border-t pt-4">
                    <h3 className="font-semibold">Result</h3>
                    {renderResult()}
                  </div>
                )}
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeDialog} data-testid="button-cancel-execution">
              Cancel
            </Button>
            <Button
              onClick={handleExecuteTool}
              disabled={executeMutation.isPending}
              data-testid="button-execute-tool"
            >
              {executeMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Executing...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Execute
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
