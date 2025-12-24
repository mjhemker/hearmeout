import React from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Image } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Recommendation, User } from '../utils/database.types';

interface RecListProps {
  recommendations: (Recommendation & { sender: User })[];
  onRecommendationPress: (rec: Recommendation & { sender: User }) => void;
  onPlay: (rec: Recommendation) => void;
  onLater: (rec: Recommendation & { sender: User }) => void;
  onLike?: (rec: Recommendation & { sender: User }) => void;
  onRemove: (rec: Recommendation & { sender: User }) => void;
}

export default function RecList({
  recommendations,
  onRecommendationPress,
  onPlay,
  onLater,
  onLike,
  onRemove,
}: RecListProps) {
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

  const renderRecommendation = ({ item }: { item: Recommendation & { sender: User } }) => (
    <Pressable style={styles.recItem} onPress={() => onRecommendationPress(item)}>
      <View style={styles.recContent}>
        {/* Album Art */}
        <View style={styles.albumArtContainer}>
          {item.album_art_url ? (
            <Image source={{ uri: item.album_art_url }} style={styles.albumArt} />
          ) : (
            <View style={[styles.albumArt, styles.placeholderArt]}>
              <MaterialIcons name="music-note" size={20} color="#666" />
            </View>
          )}
          
          {/* Play Button */}
          {item.preview_url && (
            <Pressable style={styles.playButton} onPress={() => onPlay(item)}>
              <MaterialIcons name="play-arrow" size={16} color="#FFFFFF" />
            </Pressable>
          )}
          
          {/* Unread Indicator */}
          {!item.listened && <View style={styles.unreadDot} />}
        </View>

        {/* Track Info */}
        <View style={styles.trackInfo}>
          <Text style={styles.trackName} numberOfLines={1}>
            {item.track_name}
          </Text>
          <Text style={styles.artistName} numberOfLines={1}>
            {item.artist_name}
          </Text>
          <View style={styles.senderRow}>
            {item.sender.profile_image_url ? (
              <Image source={{ uri: item.sender.profile_image_url }} style={styles.senderAvatar} />
            ) : (
              <View style={[styles.senderAvatar, styles.placeholderAvatar]}>
                <MaterialIcons name="person" size={10} color="#666" />
              </View>
            )}
            <Text style={styles.senderName}>
              {item.sender.display_name} • {formatTimestamp(item.created_at)}
            </Text>
          </View>
          
          {/* Message Preview */}
          {item.message && (
            <Text style={styles.messagePreview} numberOfLines={1}>
              "{item.message}"
            </Text>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          {onLike && (
            <Pressable style={styles.actionButton} onPress={() => onLike(item)}>
              <MaterialIcons name="favorite" size={20} color="#1DB954" />
            </Pressable>
          )}
          <Pressable style={styles.actionButton} onPress={() => onLater(item)}>
            <MaterialIcons name="schedule" size={20} color="#FFD700" />
          </Pressable>
          <Pressable style={styles.actionButton} onPress={() => onRemove(item)}>
            <MaterialIcons name="close" size={20} color="#FF4444" />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );

  return (
    <FlatList
      data={recommendations}
      renderItem={renderRecommendation}
      keyExtractor={(item) => item.id}
      style={styles.container}
      showsVerticalScrollIndicator={false}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  recItem: {
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    padding: 12,
    marginVertical: 4,
  },
  recContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  albumArtContainer: {
    position: 'relative',
    marginRight: 12,
  },
  albumArt: {
    width: 60,
    height: 60,
    borderRadius: 8,
  },
  placeholderArt: {
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: '#1DB954',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1DB954',
  },
  trackInfo: {
    flex: 1,
    marginRight: 8,
  },
  trackName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  artistName: {
    fontSize: 14,
    color: '#B3B3B3',
    marginBottom: 4,
  },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  senderAvatar: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 6,
  },
  placeholderAvatar: {
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  senderName: {
    fontSize: 12,
    color: '#888',
  },
  messagePreview: {
    fontSize: 12,
    color: '#B3B3B3',
    fontStyle: 'italic',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  separator: {
    height: 1,
    backgroundColor: '#333',
    marginVertical: 4,
  },
});