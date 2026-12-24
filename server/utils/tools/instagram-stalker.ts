import axios from 'axios';

export interface InstagramStalkerInput {
  username: string;
}

export interface InstagramStalkerOutput {
  username: string;
  name: string;
  bio: string;
  profilePic: string;
  posts: number;
  followers: number;
  following: number;
  url: string;
}

export async function instagramStalkerHandler(input: InstagramStalkerInput): Promise<InstagramStalkerOutput> {
  if (!input.username || input.username.trim().length === 0) {
    throw new Error('Instagram username is required');
  }

  const username = input.username.replace('@', '').trim();

  try {
    // Note: Instagram's API is restricted. This is a simplified implementation.
    // In production, you'd need proper Instagram Graph API credentials.
    const url = `https://www.instagram.com/${username}/?__a=1`;
    
    // Validate constructed URL (defense in depth)
    const validation = await import('./url-validator').then(m => m.validateUrl(url, 'instagram'));
    if (!validation.valid) {
      throw new Error('Invalid Instagram URL constructed');
    }
    
    const response = await axios.get(url, {
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json'
      }
    });

    const user = response.data?.graphql?.user || response.data?.user;
    
    if (!user) {
      throw new Error('Unable to fetch user data');
    }

    return {
      username: user.username,
      name: user.full_name || user.username,
      bio: user.biography || 'No bio',
      profilePic: user.profile_pic_url_hd || user.profile_pic_url,
      posts: user.edge_owner_to_timeline_media?.count || 0,
      followers: user.edge_followed_by?.count || 0,
      following: user.edge_follow?.count || 0,
      url: `https://instagram.com/${username}`
    };
  } catch (error: any) {
    throw new Error(`Instagram stalking failed: This feature requires premium API access or Instagram login.`);
  }
}
