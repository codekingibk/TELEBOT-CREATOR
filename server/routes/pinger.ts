
import { Express, Request, Response } from 'express';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

interface PingUrl {
  url: string;
  status: 'online' | 'offline' | 'pending';
  lastPinged: string | null;
  responseTime?: number;
}

const urlsFilePath = path.join(process.cwd(), 'pinger-urls.json');
let urls: PingUrl[] = [];

// Load URLs from file
function loadUrls() {
  try {
    if (fs.existsSync(urlsFilePath)) {
      const fileContent = fs.readFileSync(urlsFilePath, 'utf-8');
      if (fileContent) {
        urls = JSON.parse(fileContent);
      }
    }
  } catch (error) {
    console.error('Error loading pinger URLs:', error);
    urls = [];
  }
}

// Save URLs to file
function saveUrls() {
  try {
    fs.writeFileSync(urlsFilePath, JSON.stringify(urls, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error saving pinger URLs:', error);
  }
}

// Ping all URLs
async function pingUrls() {
  if (urls.length === 0) return;

  console.log(`[${new Date().toISOString()}] Pinging ${urls.length} URLs...`);
  
  for (const urlData of urls) {
    const startTime = Date.now();
    try {
      const response = await axios.get(urlData.url, {
        timeout: 10000,
        validateStatus: () => true, // Accept any status code
      });
      const responseTime = Date.now() - startTime;
      
      urlData.status = response.status >= 200 && response.status < 300 ? 'online' : 'offline';
      urlData.responseTime = responseTime;
      console.log(`[${new Date().toISOString()}] Pinged ${urlData.url} | Status: ${response.status} | Time: ${responseTime}ms`);
    } catch (error: any) {
      urlData.status = 'offline';
      urlData.responseTime = undefined;
      console.error(`[${new Date().toISOString()}] Error pinging ${urlData.url}: ${error.message}`);
    }
    urlData.lastPinged = new Date().toISOString();
  }
  
  saveUrls();
}

// Ping self (the current application)
async function pingSelf() {
  const selfUrl = `http://0.0.0.0:${process.env.PORT || 5000}/api/health`;
  try {
    await axios.get(selfUrl, { timeout: 5000 });
    console.log(`[${new Date().toISOString()}] Self-ping successful`);
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Self-ping failed`);
  }
}

// Initialize
loadUrls();

// Ping every 30 seconds (30,000 milliseconds)
setInterval(async () => {
  await pingSelf();
  await pingUrls();
}, 30000);

// Initial ping on startup
setTimeout(async () => {
  await pingSelf();
  await pingUrls();
}, 5000);

export function registerPingerRoutes(app: Express) {
  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Get all URLs
  app.get('/api/pinger/urls', (_req: Request, res: Response) => {
    res.json(urls);
  });

  // Add a URL
  app.post('/api/pinger/urls', (req: Request, res: Response) => {
    const { url } = req.body;
    
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ message: 'Invalid URL' });
    }

    // Validate URL format
    try {
      new URL(url);
    } catch {
      return res.status(400).json({ message: 'Invalid URL format' });
    }

    // Check for duplicates
    if (urls.find(u => u.url === url)) {
      return res.status(400).json({ message: 'URL already exists' });
    }

    urls.push({ url, status: 'pending', lastPinged: null });
    saveUrls();
    
    // Ping the new URL immediately
    setTimeout(() => pingUrls(), 1000);
    
    res.status(201).json({ message: 'URL added successfully' });
  });

  // Delete a URL
  app.delete('/api/pinger/urls/:id', (req: Request, res: Response) => {
    const id = parseInt(req.params.id, 10);
    
    if (isNaN(id) || id < 0 || id >= urls.length) {
      return res.status(404).json({ message: 'URL not found' });
    }

    urls.splice(id, 1);
    saveUrls();
    
    res.status(200).json({ message: 'URL deleted successfully' });
  });
}
