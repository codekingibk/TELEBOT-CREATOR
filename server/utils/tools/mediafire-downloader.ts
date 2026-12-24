import axios from 'axios';
import * as cheerio from 'cheerio';
import { validateUrl } from './url-validator';

export interface MediafireDownloaderInput {
  url: string;
}

export interface MediafireDownloaderOutput {
  fileName: string;
  fileSize: string;
  fileType: string;
  downloadUrl: string;
}

export async function mediafireDownloaderHandler(input: MediafireDownloaderInput): Promise<MediafireDownloaderOutput> {
  if (!input.url) {
    throw new Error('MediaFire URL is required');
  }

  // Validate URL against SSRF attacks
  const validation = validateUrl(input.url, 'mediafire');
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid MediaFire URL');
  }

  try {
    const response = await axios.get(input.url, {
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    const $ = cheerio.load(response.data);
    
    const fileName = $('.filename').text().trim() || $('div.dl-btn-label').attr('title') || 'unknown';
    const fileSize = $('.details li').first().text().trim() || 'unknown';
    const downloadUrl = $('#downloadButton').attr('href') || '';

    if (!downloadUrl) {
      throw new Error('Could not extract download URL');
    }

    return {
      fileName,
      fileSize,
      fileType: fileName.split('.').pop() || 'unknown',
      downloadUrl
    };
  } catch (error: any) {
    throw new Error(`MediaFire download failed: ${error.message}`);
  }
}
