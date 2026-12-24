import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BotGenerationData } from '@shared/schema';
import { WizardSteps } from '@/components/WizardSteps';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { useWebSocketContext } from '@/components/WebSocketProvider';
import { Loader2, Check, AlertCircle } from 'lucide-react';
import { useLocation } from 'wouter';

const botConfigSchema = z.object({
  token: z.string().min(1, 'Bot token is required').regex(/^\d+:[A-Za-z0-9_-]+$/, 'Invalid bot token format'),
  ownerId: z.string().min(1, 'Owner ID is required'),
  name: z.string().min(1, 'Bot name is required'),
  username: z.string().min(1, 'Bot username is required'),
  description: z.string().min(10, 'Please provide a detailed description (at least 10 characters)'),
  features: z.array(z.string()).default([]),
});

type BotConfigForm = z.infer<typeof botConfigSchema>;

const featureOptions = [
  { value: 'error-handling', label: 'Advanced Error Handling' },
  { value: 'logging', label: 'Comprehensive Logging' },
  { value: 'admin-commands', label: 'Admin Commands' },
  { value: 'user-sessions', label: 'User Session Management' },
];

export default function BotGenerator() {
  const [currentStep, setCurrentStep] = useState(1);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [validatingToken, setValidatingToken] = useState(false);
  const [tokenValid, setTokenValid] = useState<boolean | null>(null);
  const { toast } = useToast();
  const { subscribe } = useWebSocketContext();
  const [, setLocation] = useLocation();
  const wsCompletedRef = useRef(false);

  useEffect(() => {
    const unsubscribeProgress = subscribe('generation-progress', (data) => {
      setProgress(data.progress || 0);
      setProgressMessage(data.message || '');
    });

    const unsubscribeComplete = subscribe('generation-complete', (data) => {
      wsCompletedRef.current = true;
      setGenerating(false);
      setProgress(100);
      setProgressMessage('Bot generated successfully!');
      toast({ 
        title: 'Success!', 
        description: `Bot "${data.name}" generated successfully!` 
      });
      setTimeout(() => {
        setLocation('/projects');
      }, 2000);
    });

    const unsubscribeError = subscribe('generation-error', (data) => {
      setGenerating(false);
      toast({ 
        title: 'Generation Failed', 
        description: data.message || 'Failed to generate bot', 
        variant: 'destructive' 
      });
    });

    return () => {
      unsubscribeProgress();
      unsubscribeComplete();
      unsubscribeError();
    };
  }, [subscribe, toast, setLocation]);

  const form = useForm<BotConfigForm>({
    resolver: zodResolver(botConfigSchema),
    defaultValues: {
      token: '',
      ownerId: '',
      name: '',
      username: '',
      description: '',
      features: ['logging'],
    },
  });

  const validateToken = async () => {
    const token = form.getValues('token');
    if (!token) {
      toast({ title: 'Error', description: 'Please enter a bot token', variant: 'destructive' });
      return;
    }

    setValidatingToken(true);
    setTokenValid(null);

    try {
      const response = await fetch('/api/generate/validate-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });

      const data = await response.json();
      setTokenValid(data.valid);

      if (data.valid) {
        toast({ title: 'Success', description: 'Bot token is valid!' });
      } else {
        toast({ title: 'Invalid Token', description: 'The bot token is not valid', variant: 'destructive' });
      }
    } catch (error) {
      setTokenValid(false);
      toast({ title: 'Error', description: 'Failed to validate token', variant: 'destructive' });
    } finally {
      setValidatingToken(false);
    }
  };

  const handleNext = async (step: number) => {
    let fieldsToValidate: (keyof BotConfigForm)[] = [];

    if (step === 1) {
      fieldsToValidate = ['token', 'ownerId', 'name', 'username'];
    } else if (step === 2) {
      fieldsToValidate = ['description'];
    }

    const isValid = await form.trigger(fieldsToValidate);
    if (isValid) {
      setCurrentStep(step + 1);
    }
  };

  const onSubmit = async (data: BotConfigForm) => {
    wsCompletedRef.current = false;
    setGenerating(true);
    setProgress(0);
    setProgressMessage('Initializing...');

    try {
      const response = await fetch('/api/generate/bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });

      if (response.status === 401) {
        setGenerating(false);
        toast({ 
          title: 'Authentication Required', 
          description: 'Please log in again to continue.', 
          variant: 'destructive' 
        });
        setTimeout(() => {
          setLocation('/login');
        }, 2000);
        return;
      }

      if (response.status === 403) {
        const errorData = await response.json();
        setGenerating(false);
        toast({ 
          title: 'Verification Required', 
          description: errorData.message || 'Please verify your email before creating bots.', 
          variant: 'destructive' 
        });
        return;
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Generation failed');
      }

      // Fallback completion handling when the WebSocket event is missed or not connected
      const result = await response.json();
      if (!wsCompletedRef.current) {
        wsCompletedRef.current = true;
        setGenerating(false);
        setProgress(100);
        setProgressMessage('Bot generated successfully!');
        toast({
          title: 'Success!',
          description: `Bot "${result.name || data.name}" generated successfully!`,
        });
        setTimeout(() => {
          setLocation('/projects');
        }, 2000);
      }
    } catch (error: any) {
      setGenerating(false);
      toast({ 
        title: 'Generation Failed', 
        description: error.message || 'Failed to generate bot. Please try again.', 
        variant: 'destructive' 
      });
    }
  };

  return (
    <div className="flex-1 p-4 sm:p-6 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8 md:mb-12">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent mb-2 md:mb-3">
            Create New Telegram Bot
          </h1>
          <p className="text-sm sm:text-base md:text-lg text-muted-foreground px-2">
            Transform your ideas into fully functional Telegram bots using AI
          </p>
        </div>

        <WizardSteps currentStep={currentStep} steps={['Bot Configuration', 'Functionality', 'Generation']} />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 md:space-y-8">
            {currentStep === 1 && (
              <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-4 sm:p-6 md:p-8 space-y-4 md:space-y-6 overflow-y-auto max-h-[80vh]">
                <FormField
                  control={form.control}
                  name="token"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2 text-foreground">
                        <i className="fas fa-key text-primary"></i>
                        Bot Token
                      </FormLabel>
                      <div className="flex gap-2">
                        <FormControl>
                          <Input 
                            placeholder="1234567890:ABCdefGHIjklMNOpqrsTUVwxyz" 
                            {...field} 
                            className="font-mono bg-input border-primary/30 focus-visible:border-primary"
                            data-testid="input-bot-token"
                          />
                        </FormControl>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={validateToken}
                          disabled={validatingToken}
                          data-testid="button-validate-token"
                        >
                          {validatingToken ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : tokenValid === true ? (
                            <Check className="w-4 h-4 text-status-online" />
                          ) : tokenValid === false ? (
                            <AlertCircle className="w-4 h-4 text-status-error" />
                          ) : (
                            'Validate'
                          )}
                        </Button>
                      </div>
                      <FormDescription>
                        Get this from @BotFather on Telegram
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="ownerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2 text-foreground">
                        <i className="fas fa-user text-primary"></i>
                        Owner ID
                      </FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="1234567890" 
                          {...field} 
                          className="font-mono bg-input border-primary/30 focus-visible:border-primary"
                          data-testid="input-owner-id"
                        />
                      </FormControl>
                      <FormDescription>
                        Your Telegram user ID. Send /start to @userinfobot to get it.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2 text-foreground">
                          <i className="fas fa-robot text-primary"></i>
                          Bot Name
                        </FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="My Awesome Bot" 
                            {...field} 
                            className="bg-input border-primary/30 focus-visible:border-primary"
                            data-testid="input-bot-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2 text-foreground">
                          <i className="fas fa-at text-primary"></i>
                          Bot Username
                        </FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="myawesomebot" 
                            {...field} 
                            className="font-mono bg-input border-primary/30 focus-visible:border-primary"
                            data-testid="input-bot-username"
                          />
                        </FormControl>
                        <FormDescription>Without the @ symbol</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button 
                    type="button" 
                    onClick={() => handleNext(1)}
                    className="bg-primary text-primary-foreground hover:bg-primary/90 w-full sm:w-auto"
                    data-testid="button-next-step-1"
                  >
                    Next <i className="fas fa-arrow-right ml-2"></i>
                  </Button>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-4 sm:p-6 md:p-8 space-y-4 md:space-y-6 overflow-y-auto max-h-[80vh]">
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2 text-foreground">
                        <i className="fas fa-list-alt text-primary"></i>
                        Bot Description
                      </FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Describe what your bot should do..." 
                          rows={8} 
                          {...field} 
                          className="bg-input border-primary/30 focus-visible:border-primary resize-none"
                          data-testid="textarea-bot-description"
                        />
                      </FormControl>
                      <FormDescription>
                        Be as detailed as possible about your bot's functionality and features.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="features"
                  render={() => (
                    <FormItem>
                      <FormLabel className="text-foreground">
                        <i className="fas fa-cogs text-primary mr-2"></i>
                        Additional Features
                      </FormLabel>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                        {featureOptions.map((option) => (
                          <FormField
                            key={option.value}
                            control={form.control}
                            name="features"
                            render={({ field }) => (
                              <FormItem className="flex items-center space-x-3 space-y-0">
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(option.value)}
                                    onCheckedChange={(checked) => {
                                      const newValue = checked
                                        ? [...(field.value || []), option.value]
                                        : field.value?.filter((val) => val !== option.value) || [];
                                      field.onChange(newValue);
                                    }}
                                    data-testid={`checkbox-feature-${option.value}`}
                                  />
                                </FormControl>
                                <FormLabel className="font-normal cursor-pointer text-foreground">
                                  {option.label}
                                </FormLabel>
                              </FormItem>
                            )}
                          />
                        ))}
                      </div>
                    </FormItem>
                  )}
                />

                <div className="flex flex-col sm:flex-row justify-between gap-3 pt-2">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setCurrentStep(1)}
                    className="w-full sm:w-auto"
                    data-testid="button-prev-step-2"
                  >
                    <i className="fas fa-arrow-left mr-2"></i> Previous
                  </Button>
                  <Button 
                    type="button" 
                    onClick={() => handleNext(2)}
                    className="bg-primary text-primary-foreground hover:bg-primary/90 w-full sm:w-auto"
                    data-testid="button-next-step-2"
                  >
                    Next <i className="fas fa-arrow-right ml-2"></i>
                  </Button>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-4 md:space-y-6 overflow-y-auto max-h-[80vh]">
                <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-4 sm:p-6 md:p-8">
                  <h3 className="text-xl font-semibold text-primary mb-6">
                    <i className="fas fa-eye mr-2"></i>
                    Preview Configuration
                  </h3>
                  <div className="space-y-4 text-sm">
                    <div className="flex justify-between py-2 border-b border-primary/10">
                      <span className="text-muted-foreground">Bot Name:</span>
                      <span className="font-mono text-foreground">{form.watch('name')}</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-primary/10">
                      <span className="text-muted-foreground">Username:</span>
                      <span className="font-mono text-foreground">@{form.watch('username')}</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-primary/10">
                      <span className="text-muted-foreground">Owner ID:</span>
                      <span className="font-mono text-foreground">{form.watch('ownerId')}</span>
                    </div>
                    <div className="py-2">
                      <span className="text-muted-foreground block mb-2">Description:</span>
                      <p className="text-foreground bg-primary/5 p-3 rounded border border-primary/10">
                        {form.watch('description')}
                      </p>
                    </div>
                    {form.watch('features')?.length > 0 && (
                      <div className="py-2">
                        <span className="text-muted-foreground block mb-2">Features:</span>
                        <div className="flex flex-wrap gap-2">
                          {form.watch('features')?.map((feature) => (
                            <span key={feature} className="px-3 py-1 bg-primary/20 text-primary text-xs rounded-full border border-primary/30">
                              {featureOptions.find((f) => f.value === feature)?.label}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {generating && (
                  <div className="bg-card/50 backdrop-blur-sm border border-primary/20 rounded-lg p-4 sm:p-6 md:p-8">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-foreground font-medium">{progressMessage || 'Generating...'}</span>
                        <span className="text-primary font-bold">{progress}%</span>
                      </div>
                      <div className="h-2 bg-primary/20 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-primary to-primary/70 transition-all duration-500 ease-out"
                          style={{ width: `${progress}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row justify-between gap-3 pt-2">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setCurrentStep(2)}
                    disabled={generating}
                    className="w-full sm:w-auto"
                    data-testid="button-prev-step-3"
                  >
                    <i className="fas fa-arrow-left mr-2"></i> Previous
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={generating}
                    className="bg-primary text-primary-foreground hover:bg-primary/90 w-full sm:w-auto"
                    data-testid="button-generate-bot"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-bolt mr-2"></i>
                        Generate Bot
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </form>
        </Form>
      </div>
    </div>
  );
}