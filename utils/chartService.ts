import { Track, LastfmTrack, ChartData, ChartSection } from './types';
import { getGlobalTopTracks, getTopTracksByGenre } from './lastfmApi';
import { searchTracks } from './apiOptions';
import { getCachedChartData, setCachedChartData, clearChartCache } from './chartCache';

const GENRES = ['Pop', 'Hip-Hop/Rap', 'Rock', 'Country', 'R&B', 'Electronic'];

const GENRE_ICONS: { [genre: string]: string } = {
  'Pop': 'music-note',
  'Hip-Hop/Rap': 'queue-music',
  'Rock': 'music-note',
  'Country': 'music-note',
  'R&B': 'music-note',
  'Electronic': 'music-note'
};

// Rate limiting helper
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const enrichLastfmTrackWithSpotify = async (
  lastfmTrack: LastfmTrack, 
  spotifyToken: string,
  filterLast12Months = false
): Promise<Track | null> => {
  try {
    // Add delay to prevent rate limiting
    await delay(100);
    
    // Search for the track on Spotify using track name and artist
    const searchQuery = `track:${lastfmTrack.name} artist:${lastfmTrack.artist}`;
    const searchResults = await searchTracks(spotifyToken, searchQuery);

    if (!searchResults || searchResults.length === 0) {
      // Try a broader search without track: and artist: prefixes
      await delay(100); // Additional delay for retry
      const broaderSearchQuery = `${lastfmTrack.name} ${lastfmTrack.artist}`;
      const broaderResults = await searchTracks(spotifyToken, broaderSearchQuery);
      
      if (!broaderResults || broaderResults.length === 0) {
        // Don't log warnings for rate limit issues
        return null;
      }
      
      const track = broaderResults[0];
      return filterLast12Months ? filterTrackByReleaseDate(track, spotifyToken) : track;
    }

    const track = searchResults[0];
    return filterLast12Months ? filterTrackByReleaseDate(track, spotifyToken) : track;
  } catch (error) {
    // Don't log rate limit errors as they're expected
    if (!error.message?.includes('429') && !error.message?.includes('403')) {
      console.error(`Error enriching track ${lastfmTrack.name} with Spotify data:`, error);
    }
    return null;
  }
};

const filterTrackByReleaseDate = async (track: Track, spotifyToken: string): Promise<Track | null> => {
  try {
    if (!track.id) {
      console.warn(`No Spotify ID for ${track.songTitle} by ${track.songArtists?.[0]?.name}, including track`);
      return track; // If no ID, can't check release date, so include it
    }

    // Get detailed track info including release date
    const response = await fetch(`https://api.spotify.com/v1/tracks/${track.id}`, {
      headers: {
        'Authorization': `Bearer ${spotifyToken}`,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      console.warn(`Failed to get track details for ${track.songTitle} (Status: ${response.status})`);
      return null; // Exclude track if we can't verify date
    }

    const trackData = await response.json();
    const releaseDate = trackData.album?.release_date;

    if (!releaseDate) {
      console.warn(`No release date found for ${track.songTitle}, excluding from filtered results`);
      return null; // Exclude track if no release date available
    }

    // Check if release date is within last 12 months
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);

    const trackReleaseDate = new Date(releaseDate);
    
    console.log(`Checking ${track.songTitle} - released ${releaseDate} (12 months ago: ${twelveMonthsAgo.toISOString().split('T')[0]})`);
    
    if (trackReleaseDate >= twelveMonthsAgo) {
      console.log(`✅ Including ${track.songTitle} - within 12 months`);
      return track; // Track is within last 12 months
    } else {
      console.log(`❌ Filtered out ${track.songTitle} by ${track.songArtists?.[0]?.name} - released ${releaseDate} (too old)`);
      return null; // Track is older than 12 months
    }
  } catch (error) {
    console.error(`Error checking release date for ${track.songTitle}:`, error);
    return null; // Exclude track if error checking date
  }
};

export const fetchGlobalTop50 = async (spotifyToken: string): Promise<Track[]> => {
  try {
    console.log('Fetching Global Top 50 from Last.fm...');
    const lastfmTracks = await getGlobalTopTracks(50);
    
    const enrichedTracks: Track[] = [];
    const batchSize = 5; // Process in smaller batches to avoid rate limiting
    
    for (let i = 0; i < lastfmTracks.length; i += batchSize) {
      const batch = lastfmTracks.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (lastfmTrack) => {
        try {
          const spotifyTrack = await enrichLastfmTrackWithSpotify(lastfmTrack, spotifyToken);
          return spotifyTrack;
        } catch (error) {
          console.error(`Error processing track ${lastfmTrack.name}:`, error);
          return null;
        }
      });
      
      const batchResults = await Promise.all(batchPromises);
      const validTracks = batchResults.filter((track): track is Track => track !== null);
      enrichedTracks.push(...validTracks);
      
      // Small delay between batches to be respectful to APIs
      if (i + batchSize < lastfmTracks.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    return enrichedTracks;
  } catch (error) {
    console.error('Error fetching Global Top 50:', error);
    throw error;
  }
};

export const fetchGenreTopTracks = async (
  genre: string, 
  spotifyToken: string,
  limit = 50
): Promise<Track[]> => {
  try {
    // Get tracks from Last.fm with date filtering built into the API call
    const lastfmTracks = await getTopTracksByGenre(genre, limit, true); // Enable 12-month filtering at API level
    
    const enrichedTracks: Track[] = [];
    const batchSize = 5; // Can use larger batches since no additional date checking needed
    
    for (let i = 0; i < lastfmTracks.length; i += batchSize) {
      const batch = lastfmTracks.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (lastfmTrack) => {
        try {
          // No need for post-processing date filtering since Last.fm already filtered
          const spotifyTrack = await enrichLastfmTrackWithSpotify(lastfmTrack, spotifyToken, false);
          return spotifyTrack;
        } catch (error) {
          console.error(`Error processing ${genre} track ${lastfmTrack.name}:`, error);
          return null;
        }
      });
      
      const batchResults = await Promise.all(batchPromises);
      const validTracks = batchResults.filter((track): track is Track => track !== null);
      enrichedTracks.push(...validTracks);
      
      // Small delay between batches
      if (i + batchSize < lastfmTracks.length) {
        await new Promise(resolve => setTimeout(resolve, 150));
      }
    }
    
    return enrichedTracks;
  } catch (error) {
    console.error(`Error fetching ${genre} top tracks:`, error);
    throw error;
  }
};

export const fetchAllChartData = async (spotifyToken: string): Promise<ChartData> => {
  try {
    // Check cache first
    const cachedData = await getCachedChartData();
    if (cachedData) {
      return cachedData;
    }

    console.log('Fetching fresh chart data...');
    return await fetchFreshChartData(spotifyToken);
  } catch (error) {
    console.error('Error fetching chart data:', error);
    
    // Try to return cached data even if expired as fallback
    const fallbackCache = await getCachedChartData();
    if (fallbackCache) {
      console.log('Using expired cache as fallback');
      return fallbackCache;
    }
    
    // If no cache available, return empty structure
    console.log('No cache available, returning empty chart data');
    const timestamp = new Date().toISOString();
    return {
      globalTop50: {
        title: 'Global Top 50',
        tracks: [],
        lastUpdated: timestamp,
        icon: 'trending-up'
      },
      genreSections: GENRES.reduce((acc, genre) => {
        acc[genre] = {
          title: genre,
          tracks: [],
          lastUpdated: timestamp,
          icon: GENRE_ICONS[genre] || 'music-note'
        };
        return acc;
      }, {} as { [genre: string]: ChartSection })
    };
  }
};

const fetchFreshChartData = async (spotifyToken: string): Promise<ChartData> => {
  const timestamp = new Date().toISOString();

  // Fetch Global Top 50
  let globalTracks: Track[] = [];
  try {
    globalTracks = await fetchGlobalTop50(spotifyToken);
  } catch (error) {
    console.error('Failed to fetch global top 50:', error);
  }

  // Fetch genre tracks
  const genreSections: { [genre: string]: ChartSection } = {};
  
  // Process genres sequentially to avoid overwhelming the APIs
  for (const genre of GENRES) {
    try {
      const genreTracks = await fetchGenreTopTracks(genre, spotifyToken, 50);
      
      genreSections[genre] = {
        title: genre,
        tracks: genreTracks,
        lastUpdated: timestamp,
        icon: GENRE_ICONS[genre] || 'music-note'
      };
      
      // Delay between genres
      await new Promise(resolve => setTimeout(resolve, 200));
    } catch (error) {
      console.error(`Failed to fetch ${genre} tracks:`, error);
      // Continue with other genres even if one fails
      genreSections[genre] = {
        title: genre,
        tracks: [],
        lastUpdated: timestamp,
        icon: GENRE_ICONS[genre] || 'music-note'
      };
    }
  }

  const chartData: ChartData = {
    globalTop50: {
      title: 'Global Top 50',
      tracks: globalTracks,
      lastUpdated: timestamp,
      icon: 'trending-up'
    },
    genreSections
  };

  // Cache the data
  await setCachedChartData(chartData);

  return chartData;
};

export const refreshChartData = async (spotifyToken: string): Promise<ChartData> => {
  // Force refresh by clearing cache first
  console.log('Force refreshing chart data...');
  await clearChartCache();
  return await fetchFreshChartData(spotifyToken);
};

export const forceRefreshWithFiltering = async (spotifyToken: string): Promise<ChartData> => {
  // Force refresh with explicit cache clearing for filtering update
  console.log('Force refreshing chart data with new filtering...');
  await clearChartCache();
  return await fetchFreshChartData(spotifyToken);
};