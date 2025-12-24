import { LastfmTrack, LastfmChartResponse } from './types';

const LASTFM_API_KEY = '9aa7fc658c7b24ce8371dd18df4f7f2d';
const LASTFM_BASE_URL = 'https://ws.audioscrobbler.com/2.0/';

export interface LastfmApiParams {
  method: string;
  limit?: number;
  tag?: string;
  from?: string;
  to?: string;
  api_key: string;
  format: 'json';
}

export const getGlobalTopTracks = async (limit = 50): Promise<LastfmTrack[]> => {
  try {
    const params: LastfmApiParams = {
      method: 'chart.gettoptracks',
      limit,
      api_key: LASTFM_API_KEY,
      format: 'json'
    };

    const queryString = new URLSearchParams(params as any).toString();
    const response = await fetch(`${LASTFM_BASE_URL}?${queryString}`);

    if (!response.ok) {
      throw new Error(`Last.fm API error: ${response.status} ${response.statusText}`);
    }

    const data: LastfmChartResponse = await response.json();
    
    if (!data.tracks || !data.tracks.track) {
      console.warn('No tracks found in Last.fm response');
      return [];
    }

    return data.tracks.track.map((track: any) => ({
      name: track.name,
      artist: track.artist.name,
      playcount: parseInt(track.playcount) || 0,
      url: track.url,
      image: track.image?.find((img: any) => img.size === 'large')?.['#text'] || '',
    }));
  } catch (error) {
    console.error('Error fetching global top tracks from Last.fm:', error);
    throw error;
  }
};

export const getTopTracksByTag = async (tag: string, limit = 50, filterLast12Months = false): Promise<LastfmTrack[]> => {
  try {
    const params: LastfmApiParams = {
      method: 'tag.gettoptracks',
      tag: tag.toLowerCase(),
      limit: filterLast12Months ? limit * 2 : limit, // Get more if filtering to account for results
      api_key: LASTFM_API_KEY,
      format: 'json'
    };

    // Add date filtering for last 12 months if requested
    if (filterLast12Months) {
      const twelveMonthsAgo = new Date();
      twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);
      const now = new Date();
      
      // Last.fm uses Unix timestamps
      params.from = Math.floor(twelveMonthsAgo.getTime() / 1000).toString();
      params.to = Math.floor(now.getTime() / 1000).toString();
    }

    const queryString = new URLSearchParams(params as any).toString();
    const response = await fetch(`${LASTFM_BASE_URL}?${queryString}`);

    if (!response.ok) {
      throw new Error(`Last.fm API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    
    if (!data.tracks || !data.tracks.track) {
      console.warn(`No tracks found for tag: ${tag}${filterLast12Months ? ' (with date filter)' : ''}`);
      return [];
    }

    const tracks = data.tracks.track.map((track: any) => ({
      name: track.name,
      artist: track.artist.name,
      playcount: parseInt(track.attr?.playcount) || 0,
      url: track.url,
      image: track.image?.find((img: any) => img.size === 'large')?.['#text'] || '',
    }));

    return tracks.slice(0, limit); // Ensure we return exactly the requested limit
  } catch (error) {
    console.error(`Error fetching top tracks for tag ${tag} from Last.fm:`, error);
    throw error;
  }
};

export const getTopTracksByGenre = async (genre: string, limit = 50, filterLast12Months = false): Promise<LastfmTrack[]> => {
  // Map genre names to Last.fm tags
  const genreTagMap: { [key: string]: string } = {
    'Pop': 'pop',
    'Hip-Hop/Rap': 'hip hop',
    'Hip-Hop': 'hip hop', 
    'Rap': 'rap',
    'Rock': 'rock',
    'Country': 'country',
    'R&B': 'rnb',
    'Electronic': 'electronic'
  };

  const tag = genreTagMap[genre] || genre.toLowerCase();
  return getTopTracksByTag(tag, limit, filterLast12Months);
};