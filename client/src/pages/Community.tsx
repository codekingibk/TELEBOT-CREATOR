import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { MessageSquare, ThumbsUp, ExternalLink, Send } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Separator } from '@/components/ui/separator';

export default function Community() {
  const { toast } = useToast();
  const [showcaseDialogOpen, setShowcaseDialogOpen] = useState(false);

  const { data: showcases } = useQuery({
    queryKey: ['/api/community/showcases'],
  });

  const { data: projects } = useQuery({
    queryKey: ['/api/projects'],
  });

  const createShowcaseMutation = useMutation({
    mutationFn: (data: any) => apiRequest('POST', '/api/community/showcases', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/community/showcases'] });
      setShowcaseDialogOpen(false);
      toast({ title: 'Showcase created!' });
    },
  });

  return (
    <div className="flex-1 p-4 sm:p-6 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent mb-2">
            Community Showcase
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Discover amazing bots created by our community
          </p>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
          <p className="text-sm sm:text-base text-muted-foreground">
            Share your amazing bots with the community
          </p>
          <Dialog open={showcaseDialogOpen} onOpenChange={setShowcaseDialogOpen}>
            <DialogTrigger asChild>
              <Button className="w-full sm:w-auto">Share Your Bot</Button>
            </DialogTrigger>
            <DialogContent className="max-w-[95vw] sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Showcase Your Bot</DialogTitle>
                <DialogDescription>
                  Share your creation with the community
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                createShowcaseMutation.mutate({
                  projectId: formData.get('projectId'),
                  title: formData.get('title'),
                  description: formData.get('description'),
                  telegramLink: formData.get('telegramLink'),
                  features: [],
                });
              }}>
                <div className="space-y-4 py-4">
                  <div>
                    <Label htmlFor="projectId">Select Project</Label>
                    <Select name="projectId" required>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a project" />
                      </SelectTrigger>
                      <SelectContent>
                        {projects?.map((p: any) => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="showcase-title">Title</Label>
                    <Input id="showcase-title" name="title" required />
                  </div>
                  <div>
                    <Label htmlFor="showcase-description">Description</Label>
                    <Textarea id="showcase-description" name="description" required rows={4} />
                  </div>
                  <div>
                    <Label htmlFor="telegramLink">Telegram Bot Link</Label>
                    <Input id="telegramLink" name="telegramLink" placeholder="t.me/yourbotname" required />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" className="w-full sm:w-auto">Share</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {showcases?.map((showcase: any) => (
            <ShowcaseCard key={showcase.id} showcase={showcase} />
          ))}
          {!showcases?.length && (
            <div className="col-span-1 sm:col-span-2 text-center py-12">
              <p className="text-muted-foreground">No showcases yet. Be the first to share your bot!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ShowcaseCard({ showcase }: { showcase: any }) {
  const { toast } = useToast();
  const [commentText, setCommentText] = useState('');

  const { data: comments } = useQuery({
    queryKey: [`/api/community/showcases/${showcase.id}/comments`],
  });

  const likeMutation = useMutation({
    mutationFn: (id: string) => apiRequest('POST', `/api/community/showcases/${id}/like`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/community/showcases'] });
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: ({ showcaseId, content }: { showcaseId: string; content: string }) =>
      apiRequest('POST', `/api/community/showcases/${showcaseId}/comments`, { content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/community/showcases/${showcase.id}/comments`] });
      setCommentText('');
      toast({ title: 'Comment added!' });
    },
  });

  return (
    <Card>
      <CardHeader className="p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start justify-between gap-2">
          <div className="w-full">
            <CardTitle className="text-base sm:text-lg lg:text-xl">{showcase.title}</CardTitle>
            <CardDescription className="text-xs sm:text-sm">by {showcase.username}</CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => likeMutation.mutate(showcase.id)}
            className="self-start shrink-0"
          >
            <ThumbsUp className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
            <span className="text-xs sm:text-sm">{showcase.likes}</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
        <p className="text-xs sm:text-sm text-muted-foreground line-clamp-3">{showcase.description}</p>
        {showcase.telegramLink && (
          <Button variant="outline" size="sm" asChild className="w-full sm:w-auto">
            <a href={`https://${showcase.telegramLink}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="w-4 h-4 mr-2" />
              Try Bot on Telegram
            </a>
          </Button>
        )}

        <Separator />

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-3 h-3 sm:w-4 sm:h-4" />
            <span className="text-xs sm:text-sm font-medium">Comments ({comments?.length || 0})</span>
          </div>

          {comments && comments.length > 0 && (
            <div className="space-y-1.5 max-h-32 sm:max-h-48 overflow-y-auto">
              {comments.map((comment: any) => (
                <div key={comment.id} className="bg-muted/50 rounded p-1.5 sm:p-2 text-xs sm:text-sm">
                  <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5 sm:mb-1">
                    <span className="font-medium text-xs sm:text-sm truncate">{comment.username}</span>
                    {comment.isAdmin && (
                      <Badge variant="destructive" className="text-[10px] sm:text-xs px-1 py-0">Admin</Badge>
                    )}
                    <span className="text-[10px] sm:text-xs text-muted-foreground ml-auto shrink-0">
                      {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-xs sm:text-sm line-clamp-2">{comment.content}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-1.5 sm:gap-2">
            <Input
              placeholder="Comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && commentText.trim()) {
                  addCommentMutation.mutate({
                    showcaseId: showcase.id,
                    content: commentText,
                  });
                }
              }}
              className="flex-1 text-xs sm:text-sm h-8 sm:h-9"
            />
            <Button
              size="sm"
              disabled={!commentText.trim()}
              onClick={() => {
                if (commentText.trim()) {
                  addCommentMutation.mutate({
                    showcaseId: showcase.id,
                    content: commentText,
                  });
                }
              }}
              className="shrink-0 h-8 sm:h-9 px-2 sm:px-3"
            >
              <Send className="w-3 h-3 sm:w-4 sm:h-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}