import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Track } from '../utils/types';
import StarRating from './StarRating';

interface SongItemProps {
  track: Track;
  index?: number;
  rating?: number;
  showRating?: boolean;
  showSendButton?: boolean;
  onSendPress?: () => void;
}

export default function SongItem({ track, index, rating, showRating = false, showSendButton = false, onSendPress }: SongItemProps) {
  const formatDuration = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = ((ms % 60000) / 1000).toFixed(0);
    return `${minutes}:${parseInt(seconds) < 10 ? '0' : ''}${seconds}`;
  };

  const getArtistNames = () => {
    return track.songArtists?.map(artist => artist.name).join(', ') || 'Unknown Artist';
  };

  return (
    <View style={styles.container}>
      {index && (
        <Text style={styles.index}>{index}</Text>
      )}
      
      <Image 
        source={{ uri: track.imageUrl || 'https://via.placeholder.com/50' }}
        style={styles.albumImage}
      />
      
      <View style={styles.trackInfo}>
        <Text style={styles.songTitle} numberOfLines={1}>
          {track.songTitle}
        </Text>
        <Text style={styles.artistName} numberOfLines={1}>
          {getArtistNames()}
        </Text>
        {track.albumName && (
          <Text style={styles.albumName} numberOfLines={1}>
            {track.albumName}
          </Text>
        )}
      </View>
      
      <View style={styles.rightSection}>
        {showSendButton && (
          <Pressable style={styles.sendButton} onPress={onSendPress}>
            <MaterialIcons name="send" size={20} color="#1DB954" />
          </Pressable>
        )}
        
        {showRating && rating !== undefined ? (
          <View style={styles.ratingContainer}>
            <StarRating rating={rating} readonly size={16} />
          </View>
        ) : (
          <Text style={styles.duration}>
            {formatDuration(track.duration)}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#121212',
  },
  index: {
    color: '#b3b3b3',
    fontSize: 14,
    width: 20,
    textAlign: 'center',
    marginRight: 12,
  },
  albumImage: {
    width: 50,
    height: 50,
    borderRadius: 4,
    marginRight: 12,
  },
  trackInfo: {
    flex: 1,
    marginRight: 12,
  },
  songTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 2,
  },
  artistName: {
    color: '#b3b3b3',
    fontSize: 14,
    marginBottom: 2,
  },
  albumName: {
    color: '#7a7a7a',
    fontSize: 12,
  },
  duration: {
    color: '#b3b3b3',
    fontSize: 14,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sendButton: {
    padding: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(29, 185, 84, 0.1)',
  },
  ratingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
  },
});