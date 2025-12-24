import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, FlatList, RefreshControl, Pressable, Modal, Alert, Image, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { orderBy } from 'lodash';
import { Track, RatedSong } from '../utils/types';
import { getMyTopTracks, getRecentlyPlayed } from '../utils/apiOptions';
import { saveRating, getRating } from '../utils/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SongItem from '../components/SongItem';
import StarRating from '../components/StarRating';
import Dropdown from '../components/Dropdown';
import NewSendRecModal from '../components/NewSendRecModal';
import { getCurrentUser, createOrUpdateUser } from '../utils/friendsApi';
import ProfileSettingsScreen from './ProfileSettingsScreen';

interface ProfileScreenProps {
  token: string;
  onSignOut?: () => void;
}

const timeRangeOptions = [
  { label: 'Last Year', value: 'long_term' },
  { label: 'Last 6 Months', value: 'medium_term' },
  { label: 'Last Month', value: 'short_term' },
];

export default function ProfileScreen({ token, onSignOut }: ProfileScreenProps) {
  const [topTracks, setTopTracks] = useState<Track[]>([]);
  const [recentTracks, setRecentTracks] = useState<Track[]>([]);
  const [selectedTimeRange, setSelectedTimeRange] = useState('medium_term');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeProfileTab, setActiveProfileTab] = useState('top'); // 'top' or 'recent'
  const [trackRatings, setTrackRatings] = useState<{ [key: string]: number }>({});
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<Track | null>(null);
  const [currentRating, setCurrentRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [isEditingRating, setIsEditingRating] = useState(false);
  const [sendRecModalVisible, setSendRecModalVisible] = useState(false);
  const [trackToSend, setTrackToSend] = useState<Track | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);

  const fetchData = async () => {
    if (!token) {
      console.log('No token available for API calls');
      return;
    }
    
    console.log('Fetching data with time range:', selectedTimeRange);
    setLoading(true);
    
    try {
      // Initialize user for recommendations
      await initializeUser();
      
      console.log('Calling getMyTopTracks with token and time range:', selectedTimeRange);
      const topTracksData = await getMyTopTracks(token, selectedTimeRange);
      console.log('Top tracks result:', topTracksData ? `${topTracksData.length} tracks` : 'null');
      
      console.log('Calling getRecentlyPlayed');
      const recentTracksData = await getRecentlyPlayed(token);
      console.log('Recent tracks result:', recentTracksData ? `${recentTracksData.length} tracks` : 'null');
      
      // If API fails due to 403, use mock data for testing
      if (!topTracksData) {
        console.log('Using mock top tracks data');
        const mockTracks = generateMockTopTracks(selectedTimeRange);
        setTopTracks(mockTracks);
        await loadTrackRatings(mockTracks);
      } else {
        setTopTracks(topTracksData);
        await loadTrackRatings(topTracksData);
        console.log('Updated top tracks state');
      }
      
      if (!recentTracksData) {
        console.log('Using mock recent tracks data');
        const mockRecent = generateMockRecentTracks();
        setRecentTracks(mockRecent);
        await loadTrackRatings(mockRecent);
      } else {
        setRecentTracks(recentTracksData);
        await loadTrackRatings(recentTracksData);
        console.log('Updated recent tracks state');
      }
    } catch (error) {
      console.error('Error fetching profile data:', error);
    } finally {
      setLoading(false);
    }
  };

  const initializeUser = async () => {
    try {
      // Get Spotify user data
      const response = await fetch('https://api.spotify.com/v1/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const spotifyUser = await response.json();
        
        // Create or update user in Supabase
        const user = await createOrUpdateUser({
          spotifyId: spotifyUser.id,
          displayName: spotifyUser.display_name || spotifyUser.id,
          profileImageUrl: spotifyUser.images?.[0]?.url,
          email: spotifyUser.email || `${spotifyUser.id}@spotify.com`,
        });
        
        if (user) {
          setCurrentUserId(user.id);
        }
      }
    } catch (error) {
      console.error('Error initializing user:', error);
    }
  };

  const loadTrackRatings = async (tracks: Track[]) => {
    const ratings: { [key: string]: number } = {};
    for (const track of tracks) {
      const trackKey = `${track.songTitle}-${track.songArtists?.[0]?.name || ''}`;
      const ratedSong = await getRating(track);
      if (ratedSong) {
        ratings[trackKey] = ratedSong.rating;
      }
    }
    setTrackRatings(prev => ({ ...prev, ...ratings }));
  };

  const handleTrackPress = async (track: Track) => {
    setSelectedTrack(track);
    
    // Check if track is already rated
    const existingRating = await getRating(track);
    if (existingRating) {
      setCurrentRating(existingRating.rating);
      setReviewText(existingRating.review || '');
      setIsEditingRating(true);
    } else {
      setCurrentRating(0);
      setReviewText('');
      setIsEditingRating(false);
    }
    
    setRatingModalVisible(true);
  };

  const handleSendRecommendation = (track: Track) => {
    setTrackToSend(track);
    setSendRecModalVisible(true);
  };

  const handleSaveRating = async () => {
    if (!selectedTrack || currentRating < 0.5) {
      Alert.alert('Error', 'Please select a rating');
      return;
    }

    try {
      await saveRating(selectedTrack, currentRating, reviewText);
      
      // Update the track ratings for display
      const trackKey = `${selectedTrack.songTitle}-${selectedTrack.songArtists?.[0]?.name || ''}`;
      setTrackRatings(prev => ({
        ...prev,
        [trackKey]: currentRating
      }));
      
      setRatingModalVisible(false);
      setSelectedTrack(null);
      setCurrentRating(0);
      setReviewText('');
      setIsEditingRating(false);
    } catch (error) {
      console.error('Error saving rating:', error);
      Alert.alert('Error', 'Failed to save rating');
    }
  };

  const generateMockTopTracks = (timeRange: string): Track[] => {
    const allTracks = [
      { songTitle: "Blinding Lights", songArtists: [{ name: "The Weeknd" }], albumName: "After Hours", duration: 200000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273296e10b7488a4c9b4e9c9b9e", popularity: 95 },
      { songTitle: "Watermelon Sugar", songArtists: [{ name: "Harry Styles" }], albumName: "Fine Line", duration: 174000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273232ac0868963b14b92b1ff3d", popularity: 90 },
      { songTitle: "Levitating", songArtists: [{ name: "Dua Lipa" }], albumName: "Future Nostalgia", duration: 203000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273fe4efd08a68dd96d4db1de8f", popularity: 88 },
      { songTitle: "Good 4 U", songArtists: [{ name: "Olivia Rodrigo" }], albumName: "SOUR", duration: 178000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273a91c10fe9472d9bd89802e5a", popularity: 85 },
      { songTitle: "Stay", songArtists: [{ name: "The Kid LAROI" }, { name: "Justin Bieber" }], albumName: "STAY", duration: 141000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273e3e827cd58766c68bce35515", popularity: 82 },
      { songTitle: "As It Was", songArtists: [{ name: "Harry Styles" }], albumName: "Harry's House", duration: 167000, imageUrl: "https://i.scdn.co/image/ab67616d0000b2730d66e23ba2dd4e2b3c979a9a", popularity: 87 },
      { songTitle: "Anti-Hero", songArtists: [{ name: "Taylor Swift" }], albumName: "Midnights", duration: 200000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273bb54dde68cd23e2a268ae0f5", popularity: 93 },
      { songTitle: "Unholy", songArtists: [{ name: "Sam Smith" }, { name: "Kim Petras" }], albumName: "Unholy", duration: 156000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273a935e4689f15e8d50a4b5c79", popularity: 80 },
      { songTitle: "Heat Waves", songArtists: [{ name: "Glass Animals" }], albumName: "Dreamland", duration: 238000, imageUrl: "https://i.scdn.co/image/ab67616d0000b2731f1b80c694a2b7e847b1e1b9", popularity: 79 },
      { songTitle: "About Damn Time", songArtists: [{ name: "Lizzo" }], albumName: "Special", duration: 191000, imageUrl: "https://i.scdn.co/image/ab67616d0000b2736f7903bd19620a267a1b8c84", popularity: 78 },
      { songTitle: "Flowers", songArtists: [{ name: "Miley Cyrus" }], albumName: "Endless Summer Vacation", duration: 200000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273f4d8e47b7ce1c8c9e13e5b02", popularity: 75 },
      { songTitle: "Kill Bill", songArtists: [{ name: "SZA" }], albumName: "SOS", duration: 153000, imageUrl: "https://i.scdn.co/image/ab67616d0000b27370dbc9f47669d2824a8e5db9", popularity: 72 }
    ];

    // Use lodash orderBy to sort tracks by popularity and return appropriate subset
    const sortedTracks = orderBy(allTracks, ['popularity'], ['desc']);
    
    switch (timeRange) {
      case 'long_term':
        return sortedTracks.slice(0, 8);
      case 'medium_term':
        return sortedTracks.slice(2, 7);
      case 'short_term':
        return sortedTracks.slice(5, 9);
      default:
        return sortedTracks.slice(0, 5);
    }
  };

  const generateMockRecentTracks = (): Track[] => {
    return [
      { songTitle: "As It Was", songArtists: [{ name: "Harry Styles" }], albumName: "Harry's House", duration: 167000, imageUrl: "https://i.scdn.co/image/ab67616d0000b2730d66e23ba2dd4e2b3c979a9a", playedAt: new Date().toISOString() },
      { songTitle: "Anti-Hero", songArtists: [{ name: "Taylor Swift" }], albumName: "Midnights", duration: 200000, imageUrl: "https://i.scdn.co/image/ab67616d0000b2730b1b5b6b2b5b6b2b5b6b2b5b", playedAt: new Date().toISOString() },
    ];
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  useEffect(() => {
    fetchData();
  }, [token, selectedTimeRange]);

  const renderTopTrackItem = ({ item, index }: { item: Track; index: number }) => {
    const trackKey = `${item.songTitle}-${item.songArtists?.[0]?.name || ''}`;
    const rating = trackRatings[trackKey];
    
    return (
      <Pressable onPress={() => handleTrackPress(item)}>
        <SongItem 
          track={item} 
          index={index + 1}
          rating={rating}
          showRating={rating !== undefined}
          showSendButton={true}
          onSendPress={() => handleSendRecommendation(item)}
        />
      </Pressable>
    );
  };

  const renderRecentTrackItem = ({ item }: { item: Track }) => {
    const trackKey = `${item.songTitle}-${item.songArtists?.[0]?.name || ''}`;
    const rating = trackRatings[trackKey];
    
    return (
      <Pressable onPress={() => handleTrackPress(item)}>
        <SongItem 
          track={item}
          rating={rating}
          showRating={rating !== undefined}
          showSendButton={true}
          onSendPress={() => handleSendRecommendation(item)}
        />
      </Pressable>
    );
  };

  const renderTopTracksTab = () => (
    <View style={styles.tabContent}>
      <View style={styles.tabHeader}>
        <View style={styles.tabTitleContainer}>
          <MaterialIcons name="music-note" size={20} color="#ffffff" />
          <Text style={styles.tabTitle}>Your Top Tracks</Text>
        </View>
        <View style={styles.dropdownContainer}>
          <Dropdown
            options={timeRangeOptions}
            selectedValue={selectedTimeRange}
            onSelect={setSelectedTimeRange}
          />
        </View>
      </View>
      
      
      {loading ? (
        <Text style={styles.loadingText}>Loading...</Text>
      ) : topTracks.length > 0 ? (
        <FlatList
          data={topTracks.slice(0, 20)}
          renderItem={renderTopTrackItem}
          keyExtractor={(item, index) => `top-${index}`}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      ) : (
        <Text style={styles.emptyText}>No top tracks found</Text>
      )}
    </View>
  );

  const renderRecentlyPlayedTab = () => (
    <View style={styles.tabContent}>
      <View style={styles.tabHeader}>
        <View style={styles.tabTitleContainer}>
          <MaterialIcons name="history" size={20} color="#ffffff" />
          <Text style={styles.tabTitle}>Recently Played</Text>
        </View>
      </View>
      
      {loading ? (
        <Text style={styles.loadingText}>Loading...</Text>
      ) : recentTracks.length > 0 ? (
        <FlatList
          data={recentTracks}
          renderItem={renderRecentTrackItem}
          keyExtractor={(item, index) => `recent-${index}`}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      ) : (
        <Text style={styles.emptyText}>No recent tracks found</Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <MaterialIcons name="person" size={28} color="#1DB954" />
          <Text style={styles.title}>Your Profile</Text>
        </View>
        <Pressable 
          style={styles.settingsButton} 
          onPress={() => setSettingsModalVisible(true)}
        >
          <MaterialIcons name="settings" size={24} color="#ffffff" />
        </Pressable>
      </View>

      {/* Profile Tabs */}
      <View style={styles.profileTabBar}>
        <Pressable
          style={[styles.profileTab, activeProfileTab === 'top' && styles.activeProfileTab]}
          onPress={() => setActiveProfileTab('top')}
        >
          <Text style={[styles.profileTabText, activeProfileTab === 'top' && styles.activeProfileTabText]}>
            Top Tracks
          </Text>
        </Pressable>
        <Pressable
          style={[styles.profileTab, activeProfileTab === 'recent' && styles.activeProfileTab]}
          onPress={() => setActiveProfileTab('recent')}
        >
          <Text style={[styles.profileTabText, activeProfileTab === 'recent' && styles.activeProfileTabText]}>
            Recently Played
          </Text>
        </Pressable>
      </View>

      {/* Tab Content */}
      {activeProfileTab === 'top' ? renderTopTracksTab() : renderRecentlyPlayedTab()}

      {/* Rating Modal */}
      <Modal
        visible={ratingModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRatingModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {isEditingRating ? 'Edit Rating' : 'Rate This Song'}
            </Text>
            {selectedTrack && (
              <View style={styles.selectedTrackInfo}>
                {selectedTrack.imageUrl && (
                  <Image source={{ uri: selectedTrack.imageUrl }} style={styles.albumCover} />
                )}
                <Text style={styles.trackTitle}>{selectedTrack.songTitle}</Text>
                <Text style={styles.trackArtist}>
                  {selectedTrack.songArtists?.map(a => a.name).join(', ')}
                </Text>
                {selectedTrack.albumName && (
                  <Text style={styles.albumName}>{selectedTrack.albumName}</Text>
                )}
              </View>
            )}
            
            <View style={styles.ratingSection}>
              <Text style={styles.ratingLabel}>Rating:</Text>
              <StarRating
                rating={currentRating}
                onRatingChange={setCurrentRating}
                size={30}
              />
            </View>
            
            <View style={styles.reviewSection}>
              <Text style={styles.reviewLabel}>Review (optional):</Text>
              <TextInput
                style={styles.reviewInput}
                value={reviewText}
                onChangeText={setReviewText}
                placeholder="What did you think of this song?"
                placeholderTextColor="#666"
                multiline
                numberOfLines={3}
              />
            </View>
            
            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setRatingModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSaveRating}
              >
                <Text style={styles.saveButtonText}>
                  {isEditingRating ? 'Update Rating' : 'Save Rating'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Send Recommendation Modal */}
      <NewSendRecModal
        visible={sendRecModalVisible}
        onClose={() => {
          setSendRecModalVisible(false);
          setTrackToSend(null);
        }}
        track={trackToSend}
        currentUserId={currentUserId}
      />

      {/* Profile Settings Modal */}
      <Modal
        visible={settingsModalVisible}
        animationType="slide"
        presentationStyle="formSheet"
        onRequestClose={() => setSettingsModalVisible(false)}
      >
        <ProfileSettingsScreen
          token={token}
          onSignOut={() => {
            setSettingsModalVisible(false);
            onSignOut?.();
          }}
          onGoBack={() => setSettingsModalVisible(false)}
        />
      </Modal>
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
    padding: 20,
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
  settingsButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#2a2a2a',
  },
  profileTabBar: {
    flexDirection: 'row',
    backgroundColor: '#1e1e1e',
    marginHorizontal: 16,
    marginVertical: 16,
    borderRadius: 8,
    padding: 4,
  },
  profileTab: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
  },
  activeProfileTab: {
    backgroundColor: '#1DB954',
  },
  profileTabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#b3b3b3',
  },
  activeProfileTabText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  tabContent: {
    flex: 1,
  },
  tabHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  tabTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  tabTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  dropdownContainer: {
    width: 150,
  },
  separator: {
    height: 1,
    backgroundColor: '#333',
    marginHorizontal: 16,
  },
  loadingText: {
    color: '#b3b3b3',
    textAlign: 'center',
    padding: 20,
    fontSize: 16,
  },
  emptyText: {
    color: '#b3b3b3',
    textAlign: 'center',
    padding: 20,
    fontSize: 16,
  },
  allTimeNote: {
    backgroundColor: '#1e1e1e',
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#1DB954',
  },
  allTimeNoteText: {
    color: '#b3b3b3',
    fontSize: 14,
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    padding: 20,
    width: '90%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 15,
  },
  selectedTrackInfo: {
    alignItems: 'center',
    marginBottom: 20,
  },
  albumCover: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginBottom: 12,
  },
  trackTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 4,
  },
  trackArtist: {
    fontSize: 14,
    color: '#b3b3b3',
    textAlign: 'center',
    marginBottom: 2,
  },
  albumName: {
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  ratingSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  ratingLabel: {
    fontSize: 16,
    color: '#ffffff',
    marginBottom: 10,
  },
  reviewSection: {
    marginBottom: 20,
  },
  reviewLabel: {
    fontSize: 16,
    color: '#ffffff',
    marginBottom: 10,
  },
  reviewInput: {
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    padding: 12,
    color: '#ffffff',
    fontSize: 14,
    textAlignVertical: 'top',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  cancelButton: {
    backgroundColor: '#333',
  },
  saveButton: {
    backgroundColor: '#1DB954',
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 16,
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});