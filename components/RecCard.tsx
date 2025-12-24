import React from 'react';
import { View, Text, Image, Pressable, StyleSheet, Dimensions } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Recommendation, User } from '../utils/database.types';

interface RecCardProps {
  recommendation: Recommendation & { sender: User };
  onPress: () => void;
  onPlay: () => void;
  style?: any;
}

const { width: screenWidth } = Dimensions.get('window');
const cardWidth = screenWidth * 0.9;
const cardHeight = screenWidth * 1.1;

export default function RecCard({ recommendation, onPress, onPlay, style }: RecCardProps) {
  const formatTimestamp = (timestamp: string) => {
    const now = new Date();
    const time = new Date(timestamp);
    const diffMs = now.getTime() - time.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 1) return 'Now';
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return time.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <Pressable onPress={onPress} style={[styles.card, style]}>
      <View style={styles.cardContent}>
        {/* Album Art */}
        <View style={styles.albumArtContainer}>
          {recommendation.album_art_url ? (
            <Image 
              source={{ uri: recommendation.album_art_url }} 
              style={styles.albumArt}
            />
          ) : (
            <View style={[styles.albumArt, styles.placeholderArt]}>
              <MaterialIcons name="music-note" size={40} color="#666" />
            </View>
          )}
          
          {/* Play Button Overlay */}
          {recommendation.preview_url && (
            <Pressable style={styles.playButton} onPress={onPlay}>
              <MaterialIcons name="play-arrow" size={24} color="#FFFFFF" />
            </Pressable>
          )}
        </View>

        {/* Track Info */}
        <View style={styles.trackInfo}>
          <Text style={styles.trackName} numberOfLines={2}>
            {recommendation.track_name}
          </Text>
          <Text style={styles.artistName} numberOfLines={1}>
            {recommendation.artist_name}
          </Text>
          {recommendation.album_name && (
            <Text style={styles.albumName} numberOfLines={1}>
              {recommendation.album_name}
            </Text>
          )}
        </View>

        {/* Sender Info */}
        <View style={styles.senderInfo}>
          <View style={styles.senderContainer}>
            {recommendation.sender.profile_image_url ? (
              <Image 
                source={{ uri: recommendation.sender.profile_image_url }} 
                style={styles.senderAvatar}
              />
            ) : (
              <View style={[styles.senderAvatar, styles.placeholderAvatar]}>
                <MaterialIcons name="person" size={16} color="#666" />
              </View>
            )}
            <Text style={styles.senderName}>
              {recommendation.sender.display_name}
            </Text>
          </View>
          <Text style={styles.timestamp}>
            {formatTimestamp(recommendation.created_at)}
          </Text>
        </View>

        {/* Message */}
        {recommendation.message && (
          <View style={styles.messageContainer}>
            <Text style={styles.messageText} numberOfLines={3}>
              "{recommendation.message}"
            </Text>
          </View>
        )}

        {/* Listened Indicator */}
        {!recommendation.listened && (
          <View style={styles.unreadIndicator} />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: cardWidth,
    height: cardHeight,
    backgroundColor: '#282828',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  cardContent: {
    flex: 1,
  },
  albumArtContainer: {
    flex: 1,
    marginBottom: 16,
    position: 'relative',
  },
  albumArt: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  placeholderArt: {
    backgroundColor: '#404040',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: '#1DB954',
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  trackInfo: {
    marginBottom: 12,
  },
  trackName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  artistName: {
    fontSize: 16,
    color: '#B3B3B3',
    marginBottom: 2,
  },
  albumName: {
    fontSize: 14,
    color: '#888',
    fontStyle: 'italic',
  },
  senderInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  senderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  senderAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 8,
  },
  placeholderAvatar: {
    backgroundColor: '#404040',
    justifyContent: 'center',
    alignItems: 'center',
  },
  senderName: {
    fontSize: 14,
    color: '#B3B3B3',
    fontWeight: '500',
  },
  timestamp: {
    fontSize: 12,
    color: '#888',
  },
  messageContainer: {
    backgroundColor: '#1e1e1e',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
  },
  messageText: {
    fontSize: 14,
    color: '#B3B3B3',
    fontStyle: 'italic',
    lineHeight: 18,
  },
  unreadIndicator: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#1DB954',
  },
});