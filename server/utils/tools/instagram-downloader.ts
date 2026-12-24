import axios from 'axios';
import { validateUrl } from './url-validator';

export interface InstagramDownloaderInput {
  url: string;
}

export interface InstagramDownloaderOutput {
  type: 'image' | 'video';
  mediaUrl: string;
  thumbnail?: string;
}

export async function instagramDownloaderHandler(input: InstagramDownloaderInput): Promise<InstagramDownloaderOutput> {
  if (!input.url) {
    throw new Error('Instagram URL is required');
  }

  // Validate URL against SSRF attacks
  const validation = validateUrl(input.url, 'instagram');
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid Instagram URL');
  }

  try {
    // Using a generic approach with axios
    const response = await axios.get(`https://api.instagram.com/oembed/?url=${encodeURIComponent(input.url)}`, {
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    const data = response.data;
    
    return {
      type: data.type === 'video' ? 'video' : 'image',
      mediaUrl: data.thumbnail_url,
      thumbnail: data.thumbnail_url
    };
  } catch (error: any) {
    throw new Error(`Instagram download failed: ${error.message}. Note: This feature requires premium API access.`);
  }
}
