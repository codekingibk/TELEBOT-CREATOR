import { storage } from "../storage";
import type { InsertTool } from "@shared/schema";

const toolsData: InsertTool[] = [
  // FREE TOOLS
  {
    name: "URL Shortener",
    slug: "url-shortener",
    description: "Shorten long URLs using TinyURL service",
    category: "utility",
    tier: "free",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "URL to shorten" }
      },
      required: ["url"]
    },
    handlerKey: "url-shortener",
    rateLimit: 20,
    enabled: true
  },
  {
    name: "Website Screenshot",
    slug: "screenshot",
    description: "Capture a screenshot of any website",
    category: "utility",
    tier: "free",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "Website URL to screenshot" }
      },
      required: ["url"]
    },
    handlerKey: "screenshot",
    rateLimit: 10,
    enabled: true
  },
  {
    name: "Wikipedia Search",
    slug: "wikipedia",
    description: "Search and get summaries from Wikipedia",
    category: "search",
    tier: "free",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" }
      },
      required: ["query"]
    },
    handlerKey: "wikipedia",
    rateLimit: 15,
    enabled: true
  },
  {
    name: "Weather Information",
    slug: "weather",
    description: "Get current weather information for any location",
    category: "utility",
    tier: "free",
    inputSchema: {
      type: "object",
      properties: {
        location: { type: "string", description: "City name or location" }
      },
      required: ["location"]
    },
    handlerKey: "weather",
    rateLimit: 15,
    enabled: true
  },
  {
    name: "GitHub Profile Stalker",
    slug: "github-stalker",
    description: "Get detailed information about any GitHub user",
    category: "social",
    tier: "free",
    inputSchema: {
      type: "object",
      properties: {
        username: { type: "string", description: "GitHub username" }
      },
      required: ["username"]
    },
    handlerKey: "github-stalker",
    rateLimit: 10,
    enabled: true
  },
  
  // PREMIUM TOOLS
  {
    name: "TikTok Downloader",
    slug: "tiktok-downloader",
    description: "Download TikTok videos without watermark",
    category: "downloader",
    tier: "premium",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "TikTok video URL" }
      },
      required: ["url"]
    },
    handlerKey: "tiktok-downloader",
    rateLimit: 20,
    enabled: true
  },
  {
    name: "Instagram Downloader",
    slug: "instagram-downloader",
    description: "Download Instagram posts and reels",
    category: "downloader",
    tier: "premium",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "Instagram post URL" }
      },
      required: ["url"]
    },
    handlerKey: "instagram-downloader",
    rateLimit: 15,
    enabled: true
  },
  {
    name: "Instagram Profile Stalker",
    slug: "instagram-stalker",
    description: "Get detailed information about any Instagram account",
    category: "social",
    tier: "premium",
    inputSchema: {
      type: "object",
      properties: {
        username: { type: "string", description: "Instagram username" }
      },
      required: ["username"]
    },
    handlerKey: "instagram-stalker",
    rateLimit: 10,
    enabled: true
  },
  {
    name: "MediaFire Downloader",
    slug: "mediafire-downloader",
    description: "Get download links for MediaFire files",
    category: "downloader",
    tier: "premium",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "MediaFire file URL" }
      },
      required: ["url"]
    },
    handlerKey: "mediafire-downloader",
    rateLimit: 15,
    enabled: true
  },
  {
    name: "Wattpad Search",
    slug: "wattpad-search",
    description: "Search for stories on Wattpad",
    category: "search",
    tier: "premium",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" }
      },
      required: ["query"]
    },
    handlerKey: "wattpad-search",
    rateLimit: 10,
    enabled: true
  },
  {
    name: "Free Fire Profile Stalker",
    slug: "freefire-stalker",
    description: "Get Free Fire player information by user ID",
    category: "social",
    tier: "premium",
    inputSchema: {
      type: "object",
      properties: {
        userId: { type: "string", description: "Free Fire user ID" }
      },
      required: ["userId"]
    },
    handlerKey: "freefire-stalker",
    rateLimit: 10,
    enabled: true
  },
  {
    name: "Image Upscaler",
    slug: "image-upscaler",
    description: "Upscale and enhance image quality (AI-powered)",
    category: "media",
    tier: "premium",
    inputSchema: {
      type: "object",
      properties: {
        imageUrl: { type: "string", description: "Image URL to upscale" },
        scale: { type: "number", description: "Scale factor (1-4)", minimum: 1, maximum: 4 }
      },
      required: ["imageUrl"]
    },
    handlerKey: "image-upscaler",
    rateLimit: 5,
    enabled: true
  }
];

export async function seedTools(): Promise<void> {
  console.log('Seeding tools...');
  
  try {
    const existingTools = await storage.getAllTools();
    
    // Only seed if no tools exist
    if (existingTools.length === 0) {
      for (const toolData of toolsData) {
        // Check if tool with same slug already exists
        const existing = await storage.getToolBySlug(toolData.slug);
        if (!existing) {
          await storage.createTool(toolData);
          console.log(`✓ Created tool: ${toolData.name}`);
        }
      }
      console.log(`Successfully seeded ${toolsData.length} tools`);
    } else {
      console.log(`Tools already seeded (${existingTools.length} tools found)`);
    }
  } catch (error) {
    console.error('Error seeding tools:', error);
  }
}
