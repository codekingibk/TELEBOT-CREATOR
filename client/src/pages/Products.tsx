
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Server, Cpu, HardDrive, Shield, Zap, CheckCircle2 } from 'lucide-react';

export default function Products() {
  const panelPrices = [
    { ram: '1GB', cpu: '40%', price: 500 },
    { ram: '2GB', cpu: '50%', price: 1000 },
    { ram: '3GB', cpu: '60%', price: 1500 },
    { ram: '4GB', cpu: '80%', price: 2000 },
    { ram: '5GB', cpu: '110%', price: 2500 },
    { ram: '6GB', cpu: '120%', price: 3000 },
    { ram: '7GB', cpu: '130%', price: 3500 },
    { ram: '8GB', cpu: '150%', price: 4000 },
    { ram: '9GB', cpu: '180%', price: 4500 },
    { ram: '10GB', cpu: '210%', price: 5000 },
    { ram: 'Unlimited', cpu: 'Unlimited', price: 6000 },
  ];

  const vpsPrices = [
    { ram: '4GB', capacity: '20-25 panels without lag', price: 10000 },
    { ram: '8GB', capacity: '30-35 panels without lag', price: 15000 },
    { ram: '16GB', capacity: '40-45 panels without lag', price: 25000 },
  ];

  const panelBenefits = [
    'High quality servers',
    'Fast response bot',
    '10-day active guarantee',
    'Guarantee claims require proof of transaction',
  ];

  const vpsTerms = [
    'Save your data well! Seller is not responsible for lost data',
    'Free panel installation',
    'Free domain name as requested',
    'Monthly payment renewal',
    'Protect your VPS URL against DDoS',
  ];

  return (
    <div className="flex-1 p-8 overflow-y-auto">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent mb-2">
            Products & Services
          </h1>
          <p className="text-muted-foreground">By EDWARD - Premium Hosting Solutions</p>
        </div>

        {/* Panel Hosting Section */}
        <section className="mb-12">
          <div className="flex items-center gap-3 mb-6">
            <Server className="w-8 h-8 text-primary" />
            <h2 className="text-3xl font-bold">Panel Price List</h2>
            <Badge variant="secondary" className="ml-2">Node.js & Python</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {panelPrices.map((plan, index) => (
              <Card key={index} className="border-primary/30 hover:border-primary/60 transition-all">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="text-primary">{plan.ram} RAM</span>
                    <Cpu className="w-5 h-5 text-primary/70" />
                  </CardTitle>
                  <CardDescription>{plan.cpu} CPU</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-primary mb-4">
                    ₦{plan.price.toLocaleString()}
                    <span className="text-sm font-normal text-muted-foreground">/mo</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border-primary/30 mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HardDrive className="w-5 h-5 text-primary" />
                Additional Storage
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg">
                <span className="text-primary font-bold">₦500</span> per GB 
                <span className="text-muted-foreground ml-2">(Up to 50GB available)</span>
              </p>
            </CardContent>
          </Card>

          <Card className="border-primary/30 bg-primary/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-primary" />
                Panel Benefits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {panelBenefits.map((benefit, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 p-4 bg-primary/10 rounded-lg">
                <p className="text-sm font-medium">
                  Interested in reselling? Contact EDWARD for affordable reseller terms!
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* VPS Hosting Section */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <Shield className="w-8 h-8 text-primary" />
            <h2 className="text-3xl font-bold">VPS Price List</h2>
            <Badge variant="secondary" className="ml-2">High Performance</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {vpsPrices.map((plan, index) => (
              <Card key={index} className="border-primary/30 hover:border-primary/60 transition-all">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="text-primary">{plan.ram} RAM</span>
                    <Server className="w-5 h-5 text-primary/70" />
                  </CardTitle>
                  <CardDescription className="h-12">{plan.capacity}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-primary mb-4">
                    ₦{plan.price.toLocaleString()}
                    <span className="text-sm font-normal text-muted-foreground">/mo</span>
                  </div>
                  <Button className="w-full" variant="outline">
                    Choose Plan
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border-primary/30 bg-primary/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-primary" />
                VPS Purchase Terms
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {vpsTerms.map((term, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                    <span>{term}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 p-4 bg-primary/10 rounded-lg">
                <p className="text-sm font-medium">
                  Interested? Contact EDWARD for more information!
                </p>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
