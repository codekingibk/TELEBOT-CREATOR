
import { useState } from 'react';
import { useLocation } from 'wouter';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { CheckCircle2, ExternalLink, Loader2, Users, Key, Mail } from 'lucide-react';

export default function VerifyAccount() {
  const [, setLocation] = useLocation();
  const { refetchUser } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [joinedGroup, setJoinedGroup] = useState(false);

  const supportGroup = 'https://t.me/+GBxwUOxkZIE4MDg0';

  const handleVerify = async () => {
    if (!joinedGroup) {
      toast({
        title: 'Join Required',
        description: 'You must join our Telegram group first',
        variant: 'destructive',
      });
      return;
    }

    if (!email.trim()) {
      toast({
        title: 'Email Required',
        description: 'Please enter your email address',
        variant: 'destructive',
      });
      return;
    }

    if (!token.trim()) {
      toast({
        title: 'Token Required',
        description: 'Please enter the verification token',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, token }),
      });

      const data = await response.json();

      if (response.ok) {
        setVerified(true);
        await refetchUser();
        toast({
          title: 'Account Verified!',
          description: 'Your account has been successfully verified.',
        });
        setTimeout(() => setLocation('/'), 2000);
      } else {
        toast({
          title: 'Verification Failed',
          description: data.error || 'Invalid verification token',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to verify account. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  if (verified) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-accent/5">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <CheckCircle2 className="h-16 w-16 text-green-500" />
            </div>
            <CardTitle className="text-2xl">Account Verified!</CardTitle>
            <CardDescription>Redirecting to dashboard...</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-accent/5">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Verify Your Account</CardTitle>
          <CardDescription>
            Join our Telegram group to complete verification
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-primary/10 border border-primary/30 rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              <p className="text-sm font-medium">Step 1: Join Our Telegram Group</p>
            </div>
            <p className="text-xs text-muted-foreground">
              Join our Telegram support group where you'll find the verification token
            </p>
            <Button 
              onClick={() => window.open(supportGroup, '_blank')}
              variant="default" 
              className="w-full"
              data-testid="button-telegram-group"
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Join TELEBOT Support Group
            </Button>
            <div className="flex items-center gap-2 pt-2">
              <Checkbox 
                id="joined" 
                checked={joinedGroup}
                onCheckedChange={(checked) => setJoinedGroup(checked as boolean)}
                data-testid="checkbox-joined-group"
              />
              <label 
                htmlFor="joined" 
                className="text-sm font-medium cursor-pointer"
              >
                I have joined the Telegram group
              </label>
            </div>
          </div>

          <div className="bg-primary/10 border border-primary/30 rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Key className="w-5 h-5 text-primary" />
              <p className="text-sm font-medium">Step 2: Get the Verification Token</p>
            </div>
            <p className="text-xs text-muted-foreground">
              Look for the pinned message or recent posts in the Telegram group to find the verification token
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                <span>Step 3: Enter Your Email</span>
              </div>
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="Enter your registered email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading || !joinedGroup}
              data-testid="input-email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="token">Step 4: Paste the Token Here</Label>
            <Input
              id="token"
              placeholder="Enter the token from Telegram group"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              disabled={loading || !joinedGroup}
              data-testid="input-token"
            />
          </div>

          <Button 
            onClick={handleVerify} 
            className="w-full" 
            disabled={loading || !joinedGroup}
            data-testid="button-verify"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Verifying...
              </>
            ) : (
              'Verify Account'
            )}
          </Button>

          {!joinedGroup && (
            <p className="text-xs text-muted-foreground text-center">
              Please join the Telegram group and check the box above to continue
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
