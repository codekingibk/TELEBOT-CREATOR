import { urlShortenerHandler } from './tools/url-shortener';
import { screenshotHandler } from './tools/screenshot';
import { wikipediaHandler } from './tools/wikipedia';
import { weatherHandler } from './tools/weather';
import { githubStalkerHandler } from './tools/github-stalker';
import { tiktokDownloaderHandler } from './tools/tiktok-downloader';
import { instagramDownloaderHandler } from './tools/instagram-downloader';
import { instagramStalkerHandler } from './tools/instagram-stalker';
import { mediafireDownloaderHandler } from './tools/mediafire-downloader';
import { wattpadSearchHandler } from './tools/wattpad-search';
import { freefireStalkerHandler } from './tools/frefire-stalker';
import { imageUpscalerHandler } from './tools/image-upscaler';

type ToolHandler = (input: any) => Promise<any>;

const toolHandlers: Record<string, ToolHandler> = {
  'url-shortener': urlShortenerHandler,
  'screenshot': screenshotHandler,
  'wikipedia': wikipediaHandler,
  'weather': weatherHandler,
  'github-stalker': githubStalkerHandler,
  'tiktok-downloader': tiktokDownloaderHandler,
  'instagram-downloader': instagramDownloaderHandler,
  'instagram-stalker': instagramStalkerHandler,
  'mediafire-downloader': mediafireDownloaderHandler,
  'wattpad-search': wattpadSearchHandler,
  'freefire-stalker': freefireStalkerHandler,
  'image-upscaler': imageUpscalerHandler,
};

export interface ToolExecutionInput {
  handlerKey: string;
  input: any;
}

export interface ToolExecutionResult {
  success: boolean;
  output?: any;
  error?: string;
  duration: number;
}

export async function executeToolHandler(handlerKey: string, input: any): Promise<ToolExecutionResult> {
  const startTime = Date.now();
  
  try {
    const handler = toolHandlers[handlerKey];
    
    if (!handler) {
      throw new Error(`Unknown tool handler: ${handlerKey}`);
    }

    const output = await handler(input);
    const duration = Date.now() - startTime;
    
    return {
      success: true,
      output,
      duration
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    
    return {
      success: false,
      error: error.message || 'Tool execution failed',
      duration
    };
  }
}

export function getAvailableHandlers(): string[] {
  return Object.keys(toolHandlers);
}

export function isValidHandler(handlerKey: string): boolean {
  return handlerKey in toolHandlers;
}
