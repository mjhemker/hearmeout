import { Track, SpotifyAuthResponse } from "./types";
import getEnv from "./env";

const {
  SPOTIFY_API: { TOP_TRACKS_API, DISCOVERY },
} = getEnv();

export const getMyTopTracks = async (token: string, timeRange: string = 'medium_term'): Promise<Track[] | null> => {
  try {
    const url = `${TOP_TRACKS_API}?time_range=${timeRange}&limit=50`;
    console.log('Fetching top tracks from URL:', url);
    console.log('Time range:', timeRange);
    console.log('Using token (first 20 chars):', token.substring(0, 20) + '...');
    
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json'
      }
    });

    console.log('Top tracks response status:', response.status);
    
    if (response.ok) {
      const data = await response.json();
      console.log('Top tracks data received, items count:', data.items?.length || 0);
      
      const tracks = data.items?.map((track: any) => ({
        songTitle: track.name,
        songArtists: track.artists?.map((artist: any) => ({ name: artist.name })),
        albumName: track.album?.name,
        imageUrl: track.album?.images?.[0]?.url,
        duration: track.duration_ms,
        externalUrl: track.external_urls?.spotify,
        previewUrl: track.preview_url,
      })) || [];
      
      return tracks;
    } else {
      const errorText = await response.text();
      console.error("Failed to fetch top tracks:", response.status, errorText);
      return null;
    }
  } catch (error) {
    console.error("Error fetching top tracks:", error);
    return null;
  }
};

export const getRecentlyPlayed = async (token: string): Promise<Track[] | null> => {
  try {
    const url = 'https://api.spotify.com/v1/me/player/recently-played?limit=20';
    console.log('Fetching recently played from URL:', url);
    
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json'
      }
    });

    console.log('Recently played response status:', response.status);

    if (response.ok) {
      const data = await response.json();
      console.log('Recently played data received, items count:', data.items?.length || 0);
      return data.items?.map((item: any) => ({
        songTitle: item.track.name,
        songArtists: item.track.artists?.map((artist: any) => ({ name: artist.name })),
        albumName: item.track.album?.name,
        imageUrl: item.track.album?.images?.[0]?.url,
        duration: item.track.duration_ms,
        externalUrl: item.track.external_urls?.spotify,
        previewUrl: item.track.preview_url,
        playedAt: item.played_at,
      })) || [];
    } else {
      const errorText = await response.text();
      console.error("Failed to fetch recently played:", response.status, errorText);
      return null;
    }
  } catch (error) {
    console.error("Error fetching recently played:", error);
    return null;
  }
};

export const searchTracks = async (token: string, query: string): Promise<Track[] | null> => {
  try {
    const encodedQuery = encodeURIComponent(query);
    const url = `https://api.spotify.com/v1/search?q=${encodedQuery}&type=track&limit=20`;
    
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json'
      }
    });

    if (response.ok) {
      const data = await response.json();
      return data.tracks?.items?.map((track: any) => ({
        songTitle: track.name,
        songArtists: track.artists?.map((artist: any) => ({ name: artist.name })),
        albumName: track.album?.name,
        imageUrl: track.album?.images?.[0]?.url,
        duration: track.duration_ms,
        externalUrl: track.external_urls?.spotify,
        previewUrl: track.preview_url,
        id: track.id,
      })) || [];
    } else {
      // Handle rate limiting more gracefully
      if (response.status === 429) {
        console.error("Failed to search tracks: 429", await response.json());
        throw new Error('Rate limit exceeded');
      } else if (response.status === 403) {
        console.error("Failed to search tracks: 403", "Check settings on developer.spotify.com/dashboard, the user may not be registered.");
        throw new Error('Permission denied');
      } else {
        const errorText = await response.text();
        console.error("Failed to search tracks:", response.status, errorText);
      }
      return null;
    }
  } catch (error) {
    if (error.message?.includes('Rate limit') || error.message?.includes('Permission')) {
      throw error; // Re-throw to be handled by caller
    }
    console.error("Error searching tracks:", error);
    return null;
  }
};

export const exchangeCodeForToken = async (
  code: string,
  codeVerifier: string,
  REDIRECT_URI: string,
  CLIENT_ID: string
): Promise<SpotifyAuthResponse | null> => {
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: REDIRECT_URI,
    client_id: CLIENT_ID,
    code_verifier: codeVerifier,
  });
  
  try {
    const response = await fetch(DISCOVERY.tokenEndpoint, {
      method: 'POST',
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    if (response.ok) {
      return await response.json();
    } else {
      console.error("Token exchange failed:", response.status);
      return null;
    }
  } catch (error) {
    console.error("Error exchanging code for token:", error);
    return null;
  }
};

export const createPlaylist = async (token: string, userId: string, name: string, description?: string): Promise<string | null> => {
  try {
    const url = `https://api.spotify.com/v1/users/${userId}/playlists`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        description: description || 'Liked songs from music recommendations',
        public: false,
      }),
    });

    if (response.ok) {
      const playlist = await response.json();
      console.log('Playlist created successfully:', playlist.id);
      return playlist.id;
    } else {
      const errorText = await response.text();
      console.error("Failed to create playlist:", response.status, errorText);
      return null;
    }
  } catch (error) {
    console.error("Error creating playlist:", error);
    return null;
  }
};

export const addTrackToPlaylist = async (token: string, playlistId: string, trackUri: string): Promise<boolean> => {
  try {
    // First check if track is already in the playlist to avoid duplicates
    const trackId = trackUri.replace('spotify:track:', '');
    const checkUrl = `https://api.spotify.com/v1/playlists/${playlistId}/tracks?fields=items(track.id)&limit=50`;
    
    const checkResponse = await fetch(checkUrl, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json'
      }
    });
    
    if (checkResponse.ok) {
      const playlistData = await checkResponse.json();
      const trackExists = playlistData.items?.some((item: any) => item.track?.id === trackId);
      
      if (trackExists) {
        console.log(`Track ${trackId} already exists in playlist, skipping add`);
        return true; // Consider this a success since the track is already there
      }
    }

    // Add track to playlist
    const url = `https://api.spotify.com/v1/playlists/${playlistId}/tracks`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        uris: [trackUri],
      }),
    });

    if (response.ok) {
      console.log(`✅ Track ${trackId} added to playlist successfully`);
      return true;
    } else {
      const errorText = await response.text();
      console.error("Failed to add track to playlist:", response.status, errorText);
      return false;
    }
  } catch (error) {
    console.error("Error adding track to playlist:", error);
    return false;
  }
};

export const getOrCreateLikedRecPlaylist = async (token: string, userId: string, userDbData?: any): Promise<string | null> => {
  try {
    console.log(`Checking for 'Liked Recommendations' playlist for user: ${userId}`);
    
    // First check if user has a playlist ID stored in database
    if (userDbData?.liked_recommendations_playlist_id) {
      console.log(`Found stored playlist ID: ${userDbData.liked_recommendations_playlist_id}`);
      
      // Verify the playlist still exists on Spotify
      const playlistUrl = `https://api.spotify.com/v1/playlists/${userDbData.liked_recommendations_playlist_id}`;
      const playlistResponse = await fetch(playlistUrl, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json'
        }
      });

      if (playlistResponse.ok) {
        console.log(`✅ Verified existing playlist: ${userDbData.liked_recommendations_playlist_id}`);
        return userDbData.liked_recommendations_playlist_id;
      } else {
        console.log(`❌ Stored playlist no longer exists (${playlistResponse.status}), will create new one`);
      }
    }

    // If no playlist ID stored or playlist doesn't exist, create a new one
    console.log('Creating new "Liked Recommendations" playlist...');
    const newPlaylistId = await createPlaylist(
      token, 
      userId, 
      'Liked Recommendations', 
      'Songs I liked from friend recommendations'
    );
    
    if (newPlaylistId) {
      console.log(`✅ Created new 'Liked Recommendations' playlist: ${newPlaylistId}`);
      
      // Update user's playlist ID in database
      const { getCurrentUser, updateUserPlaylistId } = await import('./friendsApi');
      const success = await updateUserPlaylistId(userId, newPlaylistId);
      if (success) {
        console.log(`✅ Updated user's playlist ID in database`);
      }
    }
    
    return newPlaylistId;
  } catch (error) {
    console.error("Error getting or creating playlist:", error);
    return null;
  }
};