import axios from 'axios';
import { validateExternalUrl } from './url-validator';

export interface UrlShortenerInput {
  url: string;
}

export interface UrlShortenerOutput {
  originalUrl: string;
  shortUrl: string;
}

export async function urlShortenerHandler(input: UrlShortenerInput): Promise<UrlShortenerOutput> {
  if (!input.url) {
    throw new Error('URL is required');
  }

  // Validate URL against SSRF attacks
  const validation = validateExternalUrl(input.url);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid URL');
  }

  try {
    const response = await axios.get(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(input.url)}`, {
      timeout: 10000
    });
    
    if (!response.data) {
      throw new Error('Failed to shorten URL');
    }

    return {
      originalUrl: input.url,
      shortUrl: response.data
    };
  } catch (error: any) {
    throw new Error(`URL shortening failed: ${error.message}`);
  }
}
