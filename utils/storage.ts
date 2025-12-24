import AsyncStorage from '@react-native-async-storage/async-storage';
import { RatedSong, Track } from './types';

const RATINGS_STORAGE_KEY = '@spotify_ratings';

export const saveRating = async (track: Track, rating: number, review?: string): Promise<void> => {
  try {
    const existingRatings = await getRatings();
    const trackKey = `${track.songTitle}-${track.songArtists?.[0]?.name || ''}`;
    
    // Round rating to nearest 0.5
    const roundedRating = Math.round(rating * 2) / 2;
    
    const ratedSong: RatedSong = {
      track,
      rating: roundedRating,
      review,
      dateRated: new Date().toISOString(),
    };
    
    const updatedRatings = {
      ...existingRatings,
      [trackKey]: ratedSong,
    };
    
    await AsyncStorage.setItem(RATINGS_STORAGE_KEY, JSON.stringify(updatedRatings));
  } catch (error) {
    console.error('Error saving rating:', error);
  }
};

export const getRatings = async (): Promise<{ [key: string]: RatedSong }> => {
  try {
    const ratingsString = await AsyncStorage.getItem(RATINGS_STORAGE_KEY);
    return ratingsString ? JSON.parse(ratingsString) : {};
  } catch (error) {
    console.error('Error getting ratings:', error);
    return {};
  }
};

export const getRating = async (track: Track): Promise<RatedSong | null> => {
  try {
    const ratings = await getRatings();
    const trackKey = `${track.songTitle}-${track.songArtists?.[0]?.name || ''}`;
    return ratings[trackKey] || null;
  } catch (error) {
    console.error('Error getting rating for track:', error);
    return null;
  }
};

export const deleteRating = async (track: Track): Promise<void> => {
  try {
    const existingRatings = await getRatings();
    const trackKey = `${track.songTitle}-${track.songArtists?.[0]?.name || ''}`;
    
    const updatedRatings = { ...existingRatings };
    delete updatedRatings[trackKey];
    
    await AsyncStorage.setItem(RATINGS_STORAGE_KEY, JSON.stringify(updatedRatings));
  } catch (error) {
    console.error('Error deleting rating:', error);
  }
};

export type SortOption = 'latest' | 'alphabetic' | 'artist' | 'rating';

export const getSortedRatings = async (sortBy: SortOption = 'latest'): Promise<RatedSong[]> => {
  try {
    const ratings = await getRatings();
    const ratingsArray = Object.values(ratings);
    
    switch (sortBy) {
      case 'latest':
        return ratingsArray.sort((a, b) => new Date(b.dateRated).getTime() - new Date(a.dateRated).getTime());
      case 'alphabetic':
        return ratingsArray.sort((a, b) => a.track.songTitle.localeCompare(b.track.songTitle));
      case 'artist':
        return ratingsArray.sort((a, b) => {
          const artistA = a.track.songArtists?.[0]?.name || '';
          const artistB = b.track.songArtists?.[0]?.name || '';
          return artistA.localeCompare(artistB);
        });
      case 'rating':
        return ratingsArray.sort((a, b) => b.rating - a.rating);
      default:
        return ratingsArray;
    }
  } catch (error) {
    console.error('Error getting sorted ratings:', error);
    return [];
  }
};