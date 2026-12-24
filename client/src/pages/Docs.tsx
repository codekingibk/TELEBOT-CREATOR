
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Bot, Mail, MessageCircle, Phone, Zap, Code, Sparkles } from 'lucide-react';

export default function Docs() {
  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-8">
      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
            <Bot className="w-10 h-10 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
              TELEBOT CREATOR
            </h1>
            <p className="text-lg text-muted-foreground">Documentation & Guide</p>
          </div>
        </div>
      </div>

      <Separator className="bg-primary/30" />

      {/* About the Creator */}
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary" />
            About the Creator
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground leading-relaxed">
            <strong className="text-primary">TELEBOT CREATOR</strong> was created by <strong>Ibukun</strong>, 
            better known as <strong>EDWARD</strong> - a passionate developer dedicated to making Telegram bot 
            development accessible to everyone.
          </p>
          
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-primary">Contact Information</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-3">
                <MessageCircle className="w-5 h-5 text-primary" />
                <span>
                  <strong>Telegram:</strong>{' '}
                  <a 
                    href="https://t.me/Edwardtech01" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    @Edwardtech01
                  </a>
                  {' '}(Best way to reach out)
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-primary/50" />
                <span className="text-muted-foreground">
                  Phone: +234 701 970 6826 (Temporarily unavailable)
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Vision & Mission */}
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2">
            <Zap className="w-6 h-6 text-primary" />
            The Vision
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground leading-relaxed">
            TELEBOT CREATOR was born from a simple yet powerful idea: <strong className="text-primary">
            What if anyone could create a Telegram bot using just natural language?</strong>
          </p>
          
          <p className="text-muted-foreground leading-relaxed">
            Traditional bot development requires extensive coding knowledge, setup time, and understanding 
            of complex APIs. TELEBOT CREATOR eliminates these barriers by leveraging the power of AI to 
            transform your ideas into fully functional Telegram bots in minutes, not hours.
          </p>

          <div className="bg-primary/10 border border-primary/30 rounded-lg p-4 mt-4">
            <h4 className="font-semibold text-primary mb-2">Our Mission</h4>
            <p className="text-sm text-muted-foreground">
              To democratize bot development and empower creators, entrepreneurs, and developers to bring 
              their automation ideas to life without the technical overhead.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Getting Started */}
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2">
            <Code className="w-6 h-6 text-primary" />
            Getting Started
          </CardTitle>
          <CardDescription>Create your first bot in 5 simple steps</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ol className="space-y-4 list-decimal list-inside">
            <li className="text-muted-foreground">
              <strong className="text-foreground">Create a bot on Telegram</strong> - Chat with 
              <a href="https://t.me/BotFather" target="_blank" className="text-primary hover:underline ml-1">
                @BotFather
              </a> and get your bot token
            </li>
            <li className="text-muted-foreground">
              <strong className="text-foreground">Sign up on TELEBOT CREATOR</strong> - Create your free account
            </li>
            <li className="text-muted-foreground">
              <strong className="text-foreground">Navigate to Bot Generator</strong> - Click "New Bot" in the sidebar
            </li>
            <li className="text-muted-foreground">
              <strong className="text-foreground">Describe your bot</strong> - Tell us what you want your bot to do using natural language
            </li>
            <li className="text-muted-foreground">
              <strong className="text-foreground">Deploy & Test</strong> - Your bot is generated and ready to use!
            </li>
          </ol>
        </CardContent>
      </Card>

      {/* Features */}
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="text-2xl">Key Features</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h4 className="font-semibold text-primary">🤖 AI-Powered Generation</h4>
              <p className="text-sm text-muted-foreground">
                Describe your bot in plain English, and our AI (powered by DeepSeek R1) generates the complete code
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold text-primary">📁 File Management</h4>
              <p className="text-sm text-muted-foreground">
                Built-in code editor to view and modify your bot's files
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold text-primary">🖥️ Terminal Access</h4>
              <p className="text-sm text-muted-foreground">
                Run commands directly in your bot's environment
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold text-primary">💬 AI Assistant</h4>
              <p className="text-sm text-muted-foreground">
                Get help with debugging, feature implementation, and best practices
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold text-primary">🚀 One-Click Deployment</h4>
              <p className="text-sm text-muted-foreground">
                Start and stop your bots with a single click
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold text-primary">📊 Project History</h4>
              <p className="text-sm text-muted-foreground">
                Keep track of all your bot projects in one place
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pricing */}
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="text-2xl">Pricing Plans</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="border border-primary/30 rounded-lg p-6 space-y-4">
              <h3 className="text-xl font-bold text-primary">Free Plan</h3>
              <p className="text-3xl font-bold">₦0<span className="text-sm font-normal text-muted-foreground">/month</span></p>
              <ul className="space-y-2 text-sm">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">✓</span>
                  <span>Up to 5 bots</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">✓</span>
                  <span>AI-powered code generation</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">✓</span>
                  <span>File manager access</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">✓</span>
                  <span>Community support</span>
                </li>
              </ul>
            </div>
            <div className="border-2 border-primary rounded-lg p-6 space-y-4 bg-primary/5">
              <h3 className="text-xl font-bold text-primary">Premium Plan</h3>
              <p className="text-3xl font-bold">₦1,000<span className="text-sm font-normal text-muted-foreground">/month</span></p>
              <ul className="space-y-2 text-sm">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">✓</span>
                  <span><strong>Unlimited bots</strong></span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">✓</span>
                  <span>Priority AI generation</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">✓</span>
                  <span>Advanced features</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">✓</span>
                  <span>Priority support</span>
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Future Plans */}
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary" />
            What's Coming Next
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            TELEBOT CREATOR is constantly evolving. Here's what we're working on:
          </p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">🔜</span>
              <span>Database integration for bot data persistence</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">🔜</span>
              <span>Advanced bot templates for common use cases</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">🔜</span>
              <span>Webhook support for better performance</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">🔜</span>
              <span>Analytics dashboard to track bot usage</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">🔜</span>
              <span>Multi-language support</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">🔜</span>
              <span>Marketplace for sharing and selling bot templates</span>
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* Support */}
      <Card className="border-primary/30 bg-primary/5">
        <CardHeader>
          <CardTitle className="text-2xl">Need Help?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            Have questions or issues? We're here to help!
          </p>
          <div className="flex flex-col gap-3">
            <a 
              href="https://t.me/Edwardtech01" 
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 bg-background border border-primary/30 rounded-lg hover:bg-primary/10 transition-colors"
            >
              <MessageCircle className="w-6 h-6 text-primary" />
              <div>
                <div className="font-semibold">Contact on Telegram</div>
                <div className="text-sm text-muted-foreground">@Edwardtech01</div>
              </div>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
