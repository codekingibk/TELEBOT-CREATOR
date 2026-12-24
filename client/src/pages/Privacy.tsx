import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  ArrowLeft,
  BarChart3,
  Cookie,
  Database,
  Lock,
  Server,
  ShieldCheck,
} from 'lucide-react';

const EFFECTIVE_DATE = 'December 24, 2026';
const CONTACT_URL = 'https://t.me/+GBxwUOxkZIE4MDg0';

function Section({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-primary">
        {icon}
        {title}
      </h2>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

export default function Privacy() {
  const { user } = useAuth();
  const backHref = user ? '/' : '/login';

  return (
    <div className="min-h-screen w-full py-10 px-4 bg-gradient-to-br from-background via-background to-accent/5">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-primary">
              Privacy Policy
            </h1>
            <p className="text-sm text-muted-foreground">
              TELEBOT CREATOR &middot; Effective {EFFECTIVE_DATE}
            </p>
          </div>
          <Link href={backHref}>
            <Button variant="outline" size="sm" data-testid="button-privacy-back">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </Link>
        </div>

        <Card className="border-primary/20 bg-card/70 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Your privacy at a glance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <p className="text-sm leading-relaxed text-muted-foreground">
              TELEBOT CREATOR (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is an AI-powered
              tool for generating Telegram bots from natural-language descriptions.
              This policy explains what information the service processes, why, and
              the choices you have. We do not sell personal information and we do
              not use advertising trackers.
            </p>

            <Section icon={<Database className="h-5 w-5" />} title="Information we collect">
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong className="text-foreground">Account details:</strong> username,
                  email address, your password (stored only as a bcrypt hash), an optional
                  Telegram ID, and a device fingerprint computed in your browser for
                  duplicate-account prevention.
                </li>
                <li>
                  <strong className="text-foreground">Bot projects:</strong> the
                  configuration you submit when generating a bot (bot token, owner ID, bot
                  name, username, description and selected features) and the files
                  generated from it. Bot tokens are sensitive: use a dedicated bot token
                  and revoke it via @BotFather if you suspect it has been exposed.
                </li>
                <li>
                  <strong className="text-foreground">Usage activity:</strong> activity logs
                  about projects (for example bot generation, start/stop events) and
                  account status such as verification and premium flags.
                </li>
                <li>
                  <strong className="text-foreground">Messages and tool requests:</strong>{' '}
                  prompts you send to the AI assistant, project descriptions you ask the
                  AI to generate, and inputs to built-in tools.
                </li>
              </ul>
            </Section>

            <Section icon={<Cookie className="h-5 w-5" />} title="Cookies and browser storage">
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong className="text-foreground">Essential session cookie:</strong>{' '}
                  <code className="text-foreground">telebot.sid</code> is an HTTP-only,
                  secure session cookie that keeps you signed in for up to 7 days. It is
                  strictly necessary for login and is not used for advertising.
                </li>
                <li>
                  <strong className="text-foreground">Browser storage:</strong> we use
                  browser storage (for example localStorage/sessionStorage) for small
                  client-side preferences such as maintenance-mode bypass state.
                </li>
                <li>
                  We do not use third-party advertising cookies or cross-site tracking
                  pixels.
                </li>
              </ul>
            </Section>

            <Section icon={<BarChart3 className="h-5 w-5" />} title="Analytics">
              <p>
                This website uses <strong className="text-foreground">Vercel Web
                Analytics</strong> and <strong className="text-foreground">Vercel Speed
                Insights</strong> to understand aggregate traffic and site performance.
                These tools are cookie-free and privacy-friendly:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Web Analytics reports aggregated, anonymized page views, referrers,
                  device/browser type and country, without identifying individual
                  visitors.
                </li>
                <li>
                  Speed Insights collects Core Web Vitals and page-load performance
                  metrics to help us improve the experience.
                </li>
                <li>
                  Analytics data is processed by Vercel Inc. on our behalf as a data
                  processor and is not used to build cross-site profiles or serve ads.
                  Vercel Web Analytics is designed to work without cookies and without
                  persistent client identifiers.
                </li>
              </ul>
            </Section>

            <Section icon={<Server className="h-5 w-5" />} title="Third-party services">
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong className="text-foreground">Vercel</strong> &mdash; hosts the
                  website frontend and provides web analytics and speed insights.
                </li>
                <li>
                  <strong className="text-foreground">Render</strong> &mdash; hosts the
                  backend API, real-time connection and bot runtime that powers the app.
                </li>
                <li>
                  <strong className="text-foreground">ZenAI / DeepSeek-compatible AI
                  API</strong> &mdash; receives your bot description and prompt text to
                  generate bot code and AI assistant responses.
                </li>
                <li>
                  <strong className="text-foreground">Telegram Bot API</strong> &mdash;
                  used to run your generated bots (when you start them) and to operate the
                  optional verification bot.
                </li>
                <li>
                  <strong className="text-foreground">Built-in utility tools</strong>{' '}
                  &mdash; when you use a tool (for example weather, Wikipedia, downloaders
                  or profile search), the input you provide is sent to the relevant
                  third-party service to produce the result.
                </li>
              </ul>
            </Section>

            <Section icon={<Lock className="h-5 w-5" />} title="How we use information">
              <ul className="list-disc pl-5 space-y-1">
                <li>Create and secure your account, sign you in and verify your email.</li>
                <li>Generate, store and run Telegram bots you ask us to create.</li>
                <li>Provide AI assistant responses and utility tools you request.</li>
                <li>Prevent abuse, enforce free-plan limits and maintain service reliability.</li>
                <li>Measure aggregate traffic and performance via Vercel Analytics.</li>
                <li>
                  Send service messages to the bot owner (for example a website health
                  alert) when the optional verification bot is enabled.
                </li>
              </ul>
            </Section>

            <Section icon={<Database className="h-5 w-5" />} title="Data storage and retention">
              <p>
                In this deployment, account and project data is kept in the backend
                instance&rsquo;s memory and reset whenever the backend restarts or is
                redeployed. Generated bot files and uploaded edits are stored on the
                backend&rsquo;s ephemeral filesystem and are also lost on restart or
                redeploy. Session cookies last up to 7 days or until you log out.
              </p>
            </Section>

            <Section icon={<ShieldCheck className="h-5 w-5" />} title="Security">
              <p>
                We use HTTPS, HTTP-only session cookies and bcrypt password hashing. No
                method of transmission or storage is completely secure, so please use a
                strong unique password and keep your bot tokens private.
              </p>
            </Section>

            <Section icon={<ShieldCheck className="h-5 w-5" />} title="Your choices and rights">
              <ul className="list-disc pl-5 space-y-1">
                <li>Log out at any time to end your session and clear your session cookie.</li>
                <li>Delete projects from your dashboard to remove their stored files.</li>
                <li>Clear browser storage in your browser settings at any time.</li>
                <li>
                  To request access to or deletion of your account data, contact us via
                  our support group.
                </li>
              </ul>
            </Section>

            <Section icon={<ShieldCheck className="h-5 w-5" />} title="Children">
              <p>
                The service is not directed to children under 13, and we do not knowingly
                collect personal information from them.
              </p>
            </Section>

            <Section icon={<ShieldCheck className="h-5 w-5" />} title="Changes to this policy">
              <p>
                We may update this policy as the service evolves. Material changes will be
                reflected by updating the effective date on this page.
              </p>
            </Section>

            <Section icon={<ShieldCheck className="h-5 w-5" />} title="Contact">
              <p>
                Questions or requests about privacy can be sent through our{' '}
                <a
                  href={CONTACT_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline"
                >
                  Telegram support group
                </a>{' '}
                or to the creator <span className="text-foreground">@Edwardtech01</span>.
              </p>
            </Section>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
          <Link href={backHref} className="text-primary hover:underline">
            {user ? 'Return to dashboard' : 'Back to login'}
          </Link>
          {!user && (
            <Link href="/register" className="text-muted-foreground hover:text-primary hover:underline">
              Create an account
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
