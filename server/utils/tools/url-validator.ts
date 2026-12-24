/**
 * URL Validation Utilities
 * Prevents SSRF (Server-Side Request Forgery) attacks by validating URLs
 */

const ALLOWED_HOSTS: Record<string, string[]> = {
  'tiktok': ['tiktok.com', 'www.tiktok.com', 'vm.tiktok.com', 'm.tiktok.com'],
  'instagram': ['instagram.com', 'www.instagram.com', 'm.instagram.com'],
  'mediafire': ['mediafire.com', 'www.mediafire.com', 'download.mediafire.com'],
  'youtube': ['youtube.com', 'www.youtube.com', 'youtu.be', 'm.youtube.com'],
  'github': ['github.com', 'www.github.com', 'api.github.com'],
  'wattpad': ['wattpad.com', 'www.wattpad.com'],
};

export interface UrlValidationResult {
  valid: boolean;
  error?: string;
  parsedUrl?: URL;
}

/**
 * Validates a URL against an allowlist of permitted hosts
 * @param urlString - The URL to validate
 * @param service - The service type (e.g., 'tiktok', 'instagram')
 * @returns Validation result with parsed URL if valid
 */
export function validateUrl(urlString: string, service: keyof typeof ALLOWED_HOSTS): UrlValidationResult {
  try {
    // Parse the URL
    const parsedUrl = new URL(urlString);
    
    // Reject non-HTTP(S) protocols
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return {
        valid: false,
        error: 'Only HTTP and HTTPS protocols are allowed'
      };
    }
    
    // Reject URLs with userinfo (username:password@host)
    if (parsedUrl.username || parsedUrl.password) {
      return {
        valid: false,
        error: 'URLs with authentication credentials are not allowed'
      };
    }
    
    // Get allowed hosts for this service
    const allowedHosts = ALLOWED_HOSTS[service];
    if (!allowedHosts) {
      return {
        valid: false,
        error: `Unknown service: ${service}`
      };
    }
    
    // Check if hostname matches any allowed host
    const hostname = parsedUrl.hostname.toLowerCase();
    const isAllowed = allowedHosts.some(allowed => 
      hostname === allowed || hostname.endsWith(`.${allowed}`)
    );
    
    if (!isAllowed) {
      return {
        valid: false,
        error: `URL must be from an allowed ${service} domain`
      };
    }
    
    // Reject localhost and private IP addresses
    if (isPrivateOrLocalhost(hostname)) {
      return {
        valid: false,
        error: 'Access to private networks is not allowed'
      };
    }
    
    return {
      valid: true,
      parsedUrl
    };
  } catch (error) {
    return {
      valid: false,
      error: 'Invalid URL format'
    };
  }
}

/**
 * Checks if a hostname is localhost or a private IP address
 */
function isPrivateOrLocalhost(hostname: string): boolean {
  // Check for localhost
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') {
    return true;
  }
  
  // Check for private IP ranges
  const ipv4Regex = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/;
  const match = hostname.match(ipv4Regex);
  
  if (match) {
    const [, a, b] = match.map(Number);
    
    // 10.0.0.0/8
    if (a === 10) return true;
    
    // 172.16.0.0/12
    if (a === 172 && b >= 16 && b <= 31) return true;
    
    // 192.168.0.0/16
    if (a === 192 && b === 168) return true;
    
    // 169.254.0.0/16 (link-local)
    if (a === 169 && b === 254) return true;
  }
  
  return false;
}

/**
 * Generic URL validator for external URLs
 */
export function validateExternalUrl(urlString: string): UrlValidationResult {
  try {
    const parsedUrl = new URL(urlString);
    
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return { valid: false, error: 'Only HTTP and HTTPS protocols are allowed' };
    }
    
    if (parsedUrl.username || parsedUrl.password) {
      return { valid: false, error: 'URLs with authentication credentials are not allowed' };
    }
    
    if (isPrivateOrLocalhost(parsedUrl.hostname)) {
      return { valid: false, error: 'Access to private networks is not allowed' };
    }
    
    return { valid: true, parsedUrl };
  } catch (error) {
    return { valid: false, error: 'Invalid URL format' };
  }
}
