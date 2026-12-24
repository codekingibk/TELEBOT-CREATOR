
import { AlertTriangle, Clock, Wrench } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useEffect, useState } from 'react';

interface MaintenancePageProps {
  message?: string;
}

export default function MaintenancePage({ message }: MaintenancePageProps) {
  const [dots, setDots] = useState('');

  useEffect(() => {
    const interval = setInterval(() => {
      setDots(prev => prev.length >= 3 ? '' : prev + '.');
    }, 500);

    return () => clearInterval(interval);
  }, []);

  const defaultMessage = "We're currently performing scheduled maintenance to improve your experience. Please check back shortly.";

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-orange-50 via-white to-orange-100 dark:from-gray-900 dark:via-black dark:to-orange-950 p-4">
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzg4ODg4OCIgc3Ryb2tlLW9wYWNpdHk9IjAuMSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-40"></div>
      
      <Card className="w-full max-w-2xl mx-auto shadow-2xl border-2 border-orange-200 dark:border-orange-900 relative z-10">
        <CardHeader className="text-center pb-4">
          <div className="flex justify-center mb-4">
            <div className="relative">
              <div className="absolute inset-0 bg-orange-500 rounded-full animate-ping opacity-75"></div>
              <div className="relative bg-orange-500 p-6 rounded-full">
                <Wrench className="h-12 w-12 text-white animate-bounce" />
              </div>
            </div>
          </div>
          
          <CardTitle className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
            Under Maintenance
          </CardTitle>
          
          <CardDescription className="text-lg text-gray-600 dark:text-gray-400">
            We'll be back soon!
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6 pb-8">
          <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 rounded-lg p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-6 w-6 text-orange-500 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                  What's happening?
                </h3>
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                  {message || defaultMessage}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 text-gray-600 dark:text-gray-400">
            <Clock className="h-5 w-5" />
            <span className="text-sm font-medium">
              Estimated downtime: A few minutes{dots}
            </span>
          </div>

          <div className="text-center space-y-3">
            <div className="flex justify-center gap-2">
              <div className="h-2 w-2 bg-orange-500 rounded-full animate-pulse"></div>
              <div className="h-2 w-2 bg-orange-500 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
              <div className="h-2 w-2 bg-orange-500 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
            </div>
            
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Our team is working hard to get things back up and running
            </p>
          </div>

          <div className="pt-4 border-t border-gray-200 dark:border-gray-800">
            <p className="text-center text-xs text-gray-500 dark:text-gray-500">
              Need urgent assistance? Contact support at{' '}
              <a href="https://t.me/+GBxwUOxkZIE4MDg0" className="text-orange-500 hover:text-orange-600 underline">
                Telegram Support
              </a>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
