import axios from 'axios';

export interface GithubStalkerInput {
  username: string;
}

export interface GithubStalkerOutput {
  username: string;
  name: string;
  bio: string;
  profilePic: string;
  url: string;
  publicRepos: number;
  followers: number;
  following: number;
  company: string;
  location: string;
  createdAt: string;
}

export async function githubStalkerHandler(input: GithubStalkerInput): Promise<GithubStalkerOutput> {
  if (!input.username || input.username.trim().length === 0) {
    throw new Error('GitHub username is required');
  }

  try {
    const response = await axios.get(`https://api.github.com/users/${input.username}`, {
      timeout: 10000,
      headers: {
        'User-Agent': 'TeleBot-Creator'
      }
    });

    const data = response.data;
    
    return {
      username: data.login,
      name: data.name || 'N/A',
      bio: data.bio || 'No bio available',
      profilePic: data.avatar_url,
      url: data.html_url,
      publicRepos: data.public_repos,
      followers: data.followers,
      following: data.following,
      company: data.company || 'N/A',
      location: data.location || 'N/A',
      createdAt: data.created_at
    };
  } catch (error: any) {
    if (error.response?.status === 404) {
      throw new Error('GitHub user not found');
    }
    throw new Error(`GitHub lookup failed: ${error.message}`);
  }
}
