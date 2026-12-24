import axios from 'axios';
import { validateExternalUrl } from './url-validator';

export interface ScreenshotInput {
  url: string;
}

export interface ScreenshotOutput {
  imageUrl: string;
  sourceUrl: string;
}

export async function screenshotHandler(input: ScreenshotInput): Promise<ScreenshotOutput> {
  if (!input.url) {
    throw new Error('URL is required');
  }

  // Validate URL against SSRF attacks
  const validation = validateExternalUrl(input.url);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid URL');
  }

  try {
    const imageUrl = `https://image.thum.io/get/fullpage/${encodeURIComponent(input.url)}`;
    
    // Verify the service is accessible
    await axios.head(imageUrl, { timeout: 5000 });
    
    return {
      imageUrl,
      sourceUrl: input.url
    };
  } catch (error: any) {
    throw new Error(`Screenshot generation failed: ${error.message}`);
  }
}
