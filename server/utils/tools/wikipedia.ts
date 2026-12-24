import axios from 'axios';
import * as cheerio from 'cheerio';

export interface WikipediaInput {
  query: string;
}

export interface WikipediaOutput {
  title: string;
  summary: string;
  url: string;
}

export async function wikipediaHandler(input: WikipediaInput): Promise<WikipediaOutput> {
  if (!input.query || input.query.trim().length === 0) {
    throw new Error('Search query is required');
  }

  try {
    const searchQuery = input.query.trim().replace(/\s+/g, '_');
    const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(searchQuery)}`;
    
    const response = await axios.get(url, {
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    
    const $ = cheerio.load(response.data);
    const title = $('#firstHeading').text().trim();
    const summary = $('#mw-content-text > div.mw-parser-output').find('p').first().text().trim();
    
    if (!title || !summary) {
      throw new Error('No results found');
    }
    
    return {
      title,
      summary: summary.substring(0, 500) + (summary.length > 500 ? '...' : ''),
      url
    };
  } catch (error: any) {
    if (error.response?.status === 404) {
      throw new Error('No Wikipedia article found for this query');
    }
    throw new Error(`Wikipedia search failed: ${error.message}`);
  }
}
