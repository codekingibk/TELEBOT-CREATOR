
import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { MessageSquare, Bug, ThumbsUp } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function Feedback() {
  const { toast } = useToast();
  const [featureDialogOpen, setFeatureDialogOpen] = useState(false);
  const [errorDialogOpen, setErrorDialogOpen] = useState(false);

  const { data: featureRequests } = useQuery({
    queryKey: ['/api/community/feature-requests'],
  });

  const { data: errorReports } = useQuery({
    queryKey: ['/api/community/error-reports'],
  });

  const createFeatureMutation = useMutation({
    mutationFn: (data: any) => apiRequest('POST', '/api/community/feature-requests', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/community/feature-requests'] });
      setFeatureDialogOpen(false);
      toast({ title: 'Feature request submitted!' });
    },
  });

  const createErrorMutation = useMutation({
    mutationFn: (data: any) => apiRequest('POST', '/api/community/error-reports', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/community/error-reports'] });
      setErrorDialogOpen(false);
      toast({ title: 'Error report submitted!' });
    },
  });

  const voteMutation = useMutation({
    mutationFn: (id: string) => apiRequest('POST', `/api/community/feature-requests/${id}/vote`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/community/feature-requests'] });
    },
  });

  return (
    <div className="flex-1 p-4 sm:p-6 md:p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent mb-2">
          Feedback
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground mb-8">
          Help us improve by sharing your ideas and reporting issues
        </p>

        <Tabs defaultValue="features" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-8 h-auto">
            <TabsTrigger value="features" className="py-3">
              <MessageSquare className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">Feature Requests</span>
              <span className="sm:hidden">Features</span>
            </TabsTrigger>
            <TabsTrigger value="errors" className="py-3">
              <Bug className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">Error Reports</span>
              <span className="sm:hidden">Errors</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="features" className="space-y-4 mt-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <p className="text-muted-foreground text-sm sm:text-base">Request new features or improvements</p>
              <Dialog open={featureDialogOpen} onOpenChange={setFeatureDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full sm:w-auto">Submit Request</Button>
                </DialogTrigger>
                <DialogContent className="max-w-[95vw] sm:max-w-[425px]">
                  <DialogHeader>
                    <DialogTitle>Feature Request</DialogTitle>
                    <DialogDescription>
                      Describe the feature you'd like to see added
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    const formData = new FormData(e.currentTarget);
                    createFeatureMutation.mutate({
                      title: formData.get('title'),
                      description: formData.get('description'),
                      category: formData.get('category'),
                      priority: formData.get('priority'),
                    });
                  }}>
                    <div className="space-y-4 py-4">
                      <div>
                        <Label htmlFor="title">Title</Label>
                        <Input id="title" name="title" required />
                      </div>
                      <div>
                        <Label htmlFor="description">Description</Label>
                        <Textarea id="description" name="description" required rows={4} />
                      </div>
                      <div>
                        <Label htmlFor="category">Category</Label>
                        <Select name="category" defaultValue="feature">
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="feature">New Feature</SelectItem>
                            <SelectItem value="improvement">Improvement</SelectItem>
                            <SelectItem value="integration">Integration</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit" className="w-full sm:w-auto">Submit</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="space-y-4">
              {featureRequests?.map((request: any) => (
                <Card key={request.id}>
                  <CardHeader>
                    <div className="flex flex-col sm:flex-row items-start justify-between gap-3">
                      <div className="flex-1 w-full">
                        <CardTitle className="text-lg sm:text-2xl">{request.title}</CardTitle>
                        <CardDescription>
                          {formatDistanceToNow(new Date(request.createdAt), { addSuffix: true })}
                        </CardDescription>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => voteMutation.mutate(request.id)}
                      >
                        <ThumbsUp className="w-4 h-4 mr-2" />
                        {request.votes}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">{request.description}</p>
                  </CardContent>
                </Card>
              ))}
              {!featureRequests?.length && (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">No feature requests yet</p>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="errors" className="space-y-4 mt-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <p className="text-muted-foreground text-sm sm:text-base">Report bugs and errors</p>
              <Dialog open={errorDialogOpen} onOpenChange={setErrorDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="destructive" className="w-full sm:w-auto">Report Error</Button>
                </DialogTrigger>
                <DialogContent className="max-w-[95vw] sm:max-w-[425px]">
                  <DialogHeader>
                    <DialogTitle>Error Report</DialogTitle>
                    <DialogDescription>
                      Help us fix issues by providing details
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    const formData = new FormData(e.currentTarget);
                    createErrorMutation.mutate({
                      title: formData.get('title'),
                      description: formData.get('description'),
                      errorMessage: formData.get('errorMessage'),
                      severity: formData.get('severity'),
                    });
                  }}>
                    <div className="space-y-4 py-4">
                      <div>
                        <Label htmlFor="error-title">Title</Label>
                        <Input id="error-title" name="title" required />
                      </div>
                      <div>
                        <Label htmlFor="error-description">Description</Label>
                        <Textarea id="error-description" name="description" required rows={4} />
                      </div>
                      <div>
                        <Label htmlFor="error-message">Error Message (if any)</Label>
                        <Textarea id="error-message" name="errorMessage" rows={3} />
                      </div>
                      <div>
                        <Label htmlFor="severity">Severity</Label>
                        <Select name="severity" defaultValue="major">
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="minor">Minor</SelectItem>
                            <SelectItem value="major">Major</SelectItem>
                            <SelectItem value="critical">Critical</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit" variant="destructive" className="w-full sm:w-auto">Submit</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="space-y-4">
              {errorReports?.map((report: any) => (
                <Card key={report.id}>
                  <CardHeader>
                    <div className="flex flex-col sm:flex-row items-start justify-between gap-3">
                      <div className="w-full">
                        <CardTitle className="text-lg sm:text-2xl">{report.title}</CardTitle>
                        <CardDescription>
                          {formatDistanceToNow(new Date(report.createdAt), { addSuffix: true })}
                        </CardDescription>
                      </div>
                      <span className={`px-2 py-1 rounded text-xs ${
                        report.status === 'resolved' ? 'bg-green-500/20 text-green-500' :
                        report.status === 'investigating' ? 'bg-yellow-500/20 text-yellow-500' :
                        'bg-red-500/20 text-red-500'
                      }`}>
                        {report.status}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">{report.description}</p>
                  </CardContent>
                </Card>
              ))}
              {!errorReports?.length && (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">No error reports yet</p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
