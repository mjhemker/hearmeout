import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import RecommendationStack from '../components/RecommendationStack';
import RecList from '../components/RecList';
import FriendSidebar from '../components/FriendSidebar';
import { Recommendation, User } from '../utils/database.types';
import { getRecommendations, addReaction, markRecommendationAsListened, getCurrentUser, createOrUpdateUser } from '../utils/friendsApi';
import { getOrCreateLikedRecPlaylist, addTrackToPlaylist } from '../utils/apiOptions';

interface RecsScreenProps {
  token: string;
}

export default function RecsScreen({ token }: RecsScreenProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [spotifyUserId, setSpotifyUserId] = useState<string | null>(null);
  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<(Recommendation & { sender: User })[]>([]);
  const [selectedFriend, setSelectedFriend] = useState<User | null>(null);
  const [viewMode, setViewMode] = useState<'received' | 'sent'>('received');
  const [displayMode, setDisplayMode] = useState<'cards' | 'list'>('cards');
  const [showSidebar, setShowSidebar] = useState(false);
  const [loading, setLoading] = useState(false);
  const [friendsRefreshTrigger, setFriendsRefreshTrigger] = useState(0);

  const triggerFriendsRefresh = () => {
    setFriendsRefreshTrigger(prev => prev + 1);
  };

  useEffect(() => {
    if (token) {
      initializeUser();
    }
  }, [token]);

  useEffect(() => {
    if (currentUser) {
      loadRecommendations();
    }
  }, [currentUser, selectedFriend, viewMode]);

  // Reset to received mode when "All Friends" is selected
  useEffect(() => {
    if (selectedFriend === null) {
      setViewMode('received');
    }
  }, [selectedFriend]);

  const initializeUser = async () => {
    try {
      // Get Spotify user data
      const response = await fetch('https://api.spotify.com/v1/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const spotifyUser = await response.json();
        setSpotifyUserId(spotifyUser.id);
        
        // Create or update user in Supabase
        const user = await createOrUpdateUser({
          spotifyId: spotifyUser.id,
          displayName: spotifyUser.display_name || spotifyUser.id,
          profileImageUrl: spotifyUser.images?.[0]?.url,
          email: spotifyUser.email || `${spotifyUser.id}@spotify.com`,
        });
        
        setCurrentUser(user);

        // Set up the playlist for liked recommendations
        const likedPlaylistId = await getOrCreateLikedRecPlaylist(token, spotifyUser.id, user);
        if (likedPlaylistId) {
          setPlaylistId(likedPlaylistId);
          console.log('Liked Recommendations playlist ready:', likedPlaylistId);
        } else {
          console.warn('Failed to set up Liked Recommendations playlist');
        }
      }
    } catch (error) {
      console.error('Error initializing user:', error);
    }
  };

  const loadRecommendations = async () => {
    if (!currentUser) return;
    
    setLoading(true);
    try {
      const recs = await getRecommendations(
        currentUser.id,
        selectedFriend?.id,
        viewMode
      );
      setRecommendations(recs);
    } catch (error) {
      console.error('Error loading recommendations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSwipeRight = async (rec: Recommendation & { sender: User }) => {
    if (!currentUser || !playlistId) return;
    
    try {
      // Add the track to the Spotify playlist if we have a track ID
      if (rec.spotify_track_id) {
        const trackUri = `spotify:track:${rec.spotify_track_id}`;
        const success = await addTrackToPlaylist(token, playlistId, trackUri);
        
        if (success) {
          Alert.alert(
            'Added to Playlist!', 
            `"${rec.track_name}" by ${rec.artist_name} has been added to your Liked Recommendations playlist.`,
            [{ text: 'OK' }]
          );
        } else {
          Alert.alert(
            'Error', 
            'Failed to add song to playlist. Please try again.',
            [{ text: 'OK' }]
          );
        }
      } else {
        Alert.alert(
          'Cannot Add Song', 
          'This recommendation doesn\'t have Spotify track information and cannot be added to your playlist.',
          [{ text: 'OK' }]
        );
      }

      // Add reaction to mark as liked
      await addReaction(rec.id, currentUser.id, 'liked');
      await markRecommendationAsListened(rec.id);
      
      // Remove from stack after adding to playlist
      setRecommendations(prev => {
        const [first, ...rest] = prev;
        if (first && first.id === rec.id) {
          return rest;
        }
        return prev.filter(r => r.id !== rec.id);
      });
      
      triggerFriendsRefresh();
    } catch (error) {
      console.error('Error handling swipe right:', error);
      Alert.alert(
        'Error', 
        'Something went wrong. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const handleSwipeLeft = async (rec: Recommendation & { sender: User }) => {
    if (!currentUser) return;
    
    try {
      // Remove from stack
      await addReaction(rec.id, currentUser.id, 'not_for_me');
      await markRecommendationAsListened(rec.id);
      setRecommendations(prev => {
        // Remove the first card (current card)
        const [first, ...rest] = prev;
        if (first && first.id === rec.id) {
          return rest;
        }
        return prev.filter(r => r.id !== rec.id); // Fallback
      });
      triggerFriendsRefresh();
    } catch (error) {
      console.error('Error handling swipe left:', error);
    }
  };

  const handleCardPress = (rec: Recommendation & { sender: User }) => {
    // TODO: Show detail modal
    console.log('Card pressed:', rec.track_name);
  };

  const handlePlay = async (rec: Recommendation) => {
    if (!currentUser) return;
    
    if (rec.preview_url) {
      // TODO: Implement audio playback
      console.log('Playing preview:', rec.preview_url);
      
      // Don't mark as listened just for playing - only mark as listened when removed
    } else {
      Alert.alert('No Preview', 'This track doesn\'t have a preview available.');
    }
  };

  const handleLater = async (rec: Recommendation & { sender: User }) => {
    // For list view "later" action - this should save for later, not add to playlist
    if (!currentUser) return;
    
    try {
      await addReaction(rec.id, currentUser.id, 'saved');
      setRecommendations(prev => {
        const index = prev.findIndex(r => r.id === rec.id);
        if (index >= 0) {
          const target = prev[index];
          const remaining = prev.filter(r => r.id !== rec.id);
          return [...remaining, target]; // Move to end
        }
        return prev;
      });
      triggerFriendsRefresh();
    } catch (error) {
      console.error('Error handling later:', error);
    }
  };

  const handleLikeInList = async (rec: Recommendation & { sender: User }) => {
    // New function specifically for adding to playlist from list view
    if (!currentUser || !playlistId) return;
    
    try {
      // Add the track to the Spotify playlist if we have a track ID
      if (rec.spotify_track_id) {
        const trackUri = `spotify:track:${rec.spotify_track_id}`;
        const success = await addTrackToPlaylist(token, playlistId, trackUri);
        
        if (success) {
          Alert.alert(
            'Added to Playlist!', 
            `"${rec.track_name}" by ${rec.artist_name} has been added to your Liked Recommendations playlist.`,
            [{ text: 'OK' }]
          );
        } else {
          Alert.alert(
            'Error', 
            'Failed to add song to playlist. Please try again.',
            [{ text: 'OK' }]
          );
          return;
        }
      } else {
        Alert.alert(
          'Cannot Add Song', 
          'This recommendation doesn\'t have Spotify track information and cannot be added to your playlist.',
          [{ text: 'OK' }]
        );
        return;
      }

      // Add reaction to mark as liked
      await addReaction(rec.id, currentUser.id, 'liked');
      await markRecommendationAsListened(rec.id);
      
      // Remove from list after adding to playlist
      setRecommendations(prev => prev.filter(r => r.id !== rec.id));
      
      triggerFriendsRefresh();
    } catch (error) {
      console.error('Error handling like in list:', error);
      Alert.alert(
        'Error', 
        'Something went wrong. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const handleRemove = async (rec: Recommendation & { sender: User }) => {
    // Same as swipe left - remove from stack
    await handleSwipeLeft(rec);
  };

  const getUnreadCount = () => {
    return recommendations.filter(rec => !rec.listened && viewMode === 'received').length;
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.titleContainer}>
        <MaterialIcons name="music-note" size={28} color="#1DB954" />
        <Text style={styles.title}>Recs</Text>
      </View>
      
      <View style={styles.headerButtons}>
        <Pressable
          style={styles.viewToggleButton}
          onPress={() => setDisplayMode(prev => prev === 'cards' ? 'list' : 'cards')}
        >
          <MaterialIcons 
            name={displayMode === 'cards' ? 'view-list' : 'view-carousel'} 
            size={24} 
            color="#FFFFFF" 
          />
        </Pressable>
        
        <Pressable
          style={styles.friendsButton}
          onPress={() => setShowSidebar(true)}
        >
          <MaterialIcons name="group" size={24} color="#FFFFFF" />
          {getUnreadCount() > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{getUnreadCount()}</Text>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );

  const renderViewToggle = () => {
    if (!selectedFriend) return null;
    
    return (
      <View style={styles.viewToggle}>
        <Pressable
          style={[styles.toggleButton, viewMode === 'received' && styles.activeToggle]}
          onPress={() => setViewMode('received')}
        >
          <Text style={[styles.toggleText, viewMode === 'received' && styles.activeToggleText]}>
            From {selectedFriend.display_name}
          </Text>
          {viewMode === 'received' && getUnreadCount() > 0 && (
            <View style={styles.toggleBadge}>
              <Text style={styles.toggleBadgeText}>{getUnreadCount()}</Text>
            </View>
          )}
        </Pressable>
        
        <Pressable
          style={[styles.toggleButton, viewMode === 'sent' && styles.activeToggle]}
          onPress={() => setViewMode('sent')}
        >
          <Text style={[styles.toggleText, viewMode === 'sent' && styles.activeToggleText]}>
            To {selectedFriend.display_name}
          </Text>
        </Pressable>
      </View>
    );
  };

  const renderSwipeGuide = () => {
    if (displayMode !== 'cards' || recommendations.length === 0) return null;
    
    return (
      <View style={styles.swipeGuide}>
        <View style={styles.swipeInstructions}>
          <View style={styles.swipeInstruction}>
            <MaterialIcons name="swipe-left" size={20} color="#FF4444" />
            <Text style={styles.instructionText}>Swipe left to remove</Text>
          </View>
          <View style={styles.swipeInstruction}>
            <MaterialIcons name="swipe-right" size={20} color="#1DB954" />
            <Text style={styles.instructionText}>Swipe right to add to playlist</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderEmptyState = () => {
    let title, message;
    
    if (!selectedFriend) {
      title = "Welcome to Recs!";
      message = "Add friends to start sharing music recommendations";
    } else if (viewMode === 'received') {
      title = "No recs yet";
      message = `You haven't received any recommendations from ${selectedFriend.display_name} yet`;
    } else {
      title = "No recs sent";
      message = `You haven't sent any recommendations to ${selectedFriend.display_name} yet`;
    }
    
    return (
      <View style={styles.emptyState}>
        <MaterialIcons name="music-note" size={80} color="#666" />
        <Text style={styles.emptyTitle}>{title}</Text>
        <Text style={styles.emptyMessage}>{message}</Text>
        
        {!selectedFriend && (
          <Pressable
            style={styles.addFriendsButton}
            onPress={() => setShowSidebar(true)}
          >
            <MaterialIcons name="group-add" size={20} color="#FFFFFF" />
            <Text style={styles.addFriendsButtonText}>Add Friends</Text>
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {renderHeader()}
      {renderViewToggle()}
      
      <View style={styles.content}>
        {renderSwipeGuide()}
        {recommendations.length > 0 ? (
          displayMode === 'cards' ? (
            <RecommendationStack
              recommendations={recommendations}
              onSwipeLeft={handleSwipeLeft}
              onSwipeRight={handleSwipeRight}
              onCardPress={handleCardPress}
              onPlay={handlePlay}
            />
          ) : (
            <RecList
              recommendations={recommendations}
              onRecommendationPress={handleCardPress}
              onPlay={handlePlay}
              onLater={handleLater}
              onLike={handleLikeInList}
              onRemove={handleRemove}
            />
          )
        ) : (
          renderEmptyState()
        )}
      </View>

      <FriendSidebar
        visible={showSidebar}
        onClose={() => setShowSidebar(false)}
        currentUserId={currentUser?.id || ''}
        selectedFriend={selectedFriend}
        onSelectFriend={setSelectedFriend}
        refreshTrigger={friendsRefreshTrigger}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  viewToggleButton: {
    padding: 8,
  },
  friendsButton: {
    position: 'relative',
    padding: 8,
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#1DB954',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: '#1e1e1e',
    margin: 16,
    borderRadius: 8,
    padding: 4,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 6,
    gap: 6,
  },
  activeToggle: {
    backgroundColor: '#1DB954',
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#B3B3B3',
  },
  activeToggleText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  toggleBadge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  toggleBadgeText: {
    color: '#1DB954',
    fontSize: 10,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 20,
    marginBottom: 12,
  },
  emptyMessage: {
    fontSize: 16,
    color: '#B3B3B3',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  addFriendsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1DB954',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  addFriendsButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  swipeGuide: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    zIndex: 10,
    alignItems: 'center',
  },
  swipeInstructions: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 30,
  },
  swipeInstruction: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  instructionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '500',
  },
});