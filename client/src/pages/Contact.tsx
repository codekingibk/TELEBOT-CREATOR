
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MessageCircle, Phone, Ban } from 'lucide-react';

export default function Contact() {
  return (
    <div className="flex-1 p-4 sm:p-6 md:p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent mb-2">
          Contact Us
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground mb-8">
          Get in touch with the creator of TELEBOT CREATOR
        </p>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Telegram Contact */}
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-primary" />
                Telegram
              </CardTitle>
              <CardDescription>Best way to reach out</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                Chat directly on Telegram for quick support and inquiries
              </p>
              <a 
                href="https://t.me/Edwardtech01" 
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button className="w-full">
                  <MessageCircle className="w-4 h-4 mr-2" />
                  @Edwardtech01
                </Button>
              </a>
            </CardContent>
          </Card>

          {/* WhatsApp Contact - Active */}
          <Card className="border-green-500/30 bg-green-500/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Phone className="w-5 h-5 text-green-500" />
                WhatsApp (Active)
              </CardTitle>
              <CardDescription>Temporary number</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                Contact via WhatsApp for support
              </p>
              <a 
                href="https://wa.me/2347054817019" 
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" className="w-full border-green-500/30 hover:bg-green-500/10">
                  <Phone className="w-4 h-4 mr-2" />
                  +234 705 481 7019
                </Button>
              </a>
            </CardContent>
          </Card>

          {/* WhatsApp Contact - Banned */}
          <Card className="border-red-500/30 bg-red-500/5 md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Ban className="w-5 h-5 text-red-500" />
                WhatsApp (Currently Unavailable)
              </CardTitle>
              <CardDescription>Main number - temporarily banned</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-2">
                This is the main WhatsApp number but it's currently banned. Please use the temporary number above.
              </p>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Phone className="w-4 h-4" />
                <span>+234 701 970 6826</span>
              </div>
            </CardContent>
          </Card>

          {/* About Section */}
          <Card className="border-primary/30 md:col-span-2">
            <CardHeader>
              <CardTitle>About the Creator</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-muted-foreground">
                <strong className="text-primary">TELEBOT CREATOR</strong> was created by <strong>Ibukun</strong>, 
                also known as <strong>EDWARD</strong> - a passionate developer dedicated to making Telegram bot 
                development accessible to everyone.
              </p>
              <p className="text-sm text-muted-foreground">
                Feel free to reach out for support, feature requests, bug reports, or just to say hi!
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
