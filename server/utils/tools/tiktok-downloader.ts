import axios from 'axios';
import { validateUrl } from './url-validator';

export interface TiktokDownloaderInput {
  url: string;
}

export interface TiktokDownloaderOutput {
  videoUrl: string;
  videoUrlNoWatermark?: string;
  audioUrl?: string;
  title?: string;
}

export async function tiktokDownloaderHandler(input: TiktokDownloaderInput): Promise<TiktokDownloaderOutput> {
  if (!input.url) {
    throw new Error('TikTok URL is required');
  }

  // Validate URL against SSRF attacks
  const validation = validateUrl(input.url, 'tiktok');
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid TikTok URL');
  }

  try {
    // Using tiklydown API from attached files
    const response = await axios.get(`https://api.tiklydown.eu.org/api/download?url=${encodeURIComponent(input.url)}`, {
      timeout: 15000
    });

    const data = response.data;
    
    if (!data || !data.video) {
      throw new Error('Failed to download TikTok video');
    }

    return {
      videoUrl: data.video.watermark || data.video.noWatermark,
      videoUrlNoWatermark: data.video.noWatermark,
      audioUrl: data.music?.play_url,
      title: data.title || 'TikTok Video'
    };
  } catch (error: any) {
    throw new Error(`TikTok download failed: ${error.message}`);
  }
}
