import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, TextInput, Modal, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { debounce } from 'lodash';
import { Track, RatedSong, ChartData } from '../utils/types';
import { getRecentlyPlayed, searchTracks } from '../utils/apiOptions';
import { saveRating, getSortedRatings, deleteRating, getRating, getRatings, SortOption } from '../utils/storage';
import { fetchAllChartData, refreshChartData, forceRefreshWithFiltering } from '../utils/chartService';
import SearchBar from '../components/SearchBar';
import SongItem from '../components/SongItem';
import StarRating from '../components/StarRating';
import Dropdown from '../components/Dropdown';
import NewSendRecModal from '../components/NewSendRecModal';
import { getCurrentUser, createOrUpdateUser } from '../utils/friendsApi';

interface RatingsScreenProps {
  token: string;
}

const sortOptions = [
  { label: 'Latest', value: 'latest' as SortOption },
  { label: 'Alphabetic', value: 'alphabetic' as SortOption },
  { label: 'Artist', value: 'artist' as SortOption },
  { label: 'Rating', value: 'rating' as SortOption },
];

export default function RatingsScreen({ token }: RatingsScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [recentTracks, setRecentTracks] = useState<Track[]>([]);
  const [ratedSongs, setRatedSongs] = useState<RatedSong[]>([]);
  const [trackRatings, setTrackRatings] = useState<{ [key: string]: number }>({});
  const [loading, setLoading] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('latest');
  const [expandedSong, setExpandedSong] = useState<string | null>(null);
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<Track | null>(null);
  const [currentRating, setCurrentRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [isEditingRating, setIsEditingRating] = useState(false);
  const [sendRecModalVisible, setSendRecModalVisible] = useState(false);
  const [trackToSend, setTrackToSend] = useState<Track | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'explore' | 'ratings'>('explore');
  const [chartData, setChartData] = useState<ChartData | null>(null);
  const [chartLoading, setChartLoading] = useState(false);
  const [selectedSection, setSelectedSection] = useState<{title: string, tracks: Track[], playlistId: string} | null>(null);
  const [sectionModalVisible, setSectionModalVisible] = useState(false);
  const [editorsPicks, setEditorsPicks] = useState<Track[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (token) {
      initializeUser();
      loadRecentTracks();
      loadRatedSongs();
      // Don't auto-load chart data to prevent rate limiting
      // loadChartData();
    }
  }, [token]);

  useEffect(() => {
    loadRatedSongs();
  }, [sortBy]);

  useEffect(() => {
    if (searchQuery.length > 0) {
      debouncedSearch();
    } else {
      setSearchResults([]);
    }
    
    // Cleanup debounce on unmount
    return () => {
      debouncedSearch.cancel();
    };
  }, [searchQuery]);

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

  const loadRecentTracks = async () => {
    try {
      const recent = await getRecentlyPlayed(token);
      if (recent) {
        setRecentTracks(recent.slice(0, 10));
        await loadTrackRatings(recent.slice(0, 10));
      } else {
        const mockTracks = generateMockRecentTracks();
        setRecentTracks(mockTracks);
        await loadTrackRatings(mockTracks);
      }
    } catch (error) {
      console.error('Error loading recent tracks:', error);
      const mockTracks = generateMockRecentTracks();
      setRecentTracks(mockTracks);
      await loadTrackRatings(mockTracks);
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
    setTrackRatings(ratings);
  };

  const generateMockRecentTracks = (): Track[] => [
    { songTitle: "As It Was", songArtists: [{ name: "Harry Styles" }], albumName: "Harry's House", duration: 167000, imageUrl: "https://i.scdn.co/image/ab67616d0000b2730d66e23ba2dd4e2b3c979a9a" },
    { songTitle: "Anti-Hero", songArtists: [{ name: "Taylor Swift" }], albumName: "Midnights", duration: 200000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273bb54dde68cd23e2a268ae0f5" },
    { songTitle: "Unholy", songArtists: [{ name: "Sam Smith" }, { name: "Kim Petras" }], albumName: "Unholy", duration: 156000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273a935e4689f15e8d50a4b5c79" },
    { songTitle: "Heat Waves", songArtists: [{ name: "Glass Animals" }], albumName: "Dreamland", duration: 238000, imageUrl: "https://i.scdn.co/image/ab67616d0000b2731f1b80c694a2b7e847b1e1b9" },
    { songTitle: "About Damn Time", songArtists: [{ name: "Lizzo" }], albumName: "Special", duration: 191000, imageUrl: "https://i.scdn.co/image/ab67616d0000b2736f7903bd19620a267a1b8c84" },
    { songTitle: "Flowers", songArtists: [{ name: "Miley Cyrus" }], albumName: "Endless Summer Vacation", duration: 200000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273f4d8e47b7ce1c8c9e13e5b02" },
    { songTitle: "Blinding Lights", songArtists: [{ name: "The Weeknd" }], albumName: "After Hours", duration: 200000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273296e10b7488a4c9b4e9c9b9e" },
    { songTitle: "Watermelon Sugar", songArtists: [{ name: "Harry Styles" }], albumName: "Fine Line", duration: 174000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273232ac0868963b14b92b1ff3d" },
    { songTitle: "Levitating", songArtists: [{ name: "Dua Lipa" }], albumName: "Future Nostalgia", duration: 203000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273fe4efd08a68dd96d4db1de8f" },
    { songTitle: "Good 4 U", songArtists: [{ name: "Olivia Rodrigo" }], albumName: "SOUR", duration: 178000, imageUrl: "https://i.scdn.co/image/ab67616d0000b273a91c10fe9472d9bd89802e5a" }
  ];

  const performSearch = async () => {
    if (searchQuery.trim().length === 0) return;
    
    setLoading(true);
    try {
      const results = await searchTracks(token, searchQuery);
      if (results) {
        setSearchResults(results);
      } else {
        setSearchResults([]);
      }
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  // Use lodash debounce to optimize search performance
  const debouncedSearch = debounce(performSearch, 300);

  const loadRatedSongs = async () => {
    try {
      console.log('Loading rated songs with sort:', sortBy);
      
      // Debug: Check raw ratings data
      const allRatings = await getRatings();
      console.log('Raw ratings from storage:', Object.keys(allRatings).length, 'ratings found');
      console.log('Sample ratings keys:', Object.keys(allRatings).slice(0, 3));
      
      const sorted = await getSortedRatings(sortBy);
      console.log('Sorted rated songs:', sorted.length);
      setRatedSongs(sorted);
    } catch (error) {
      console.error('Error loading rated songs:', error);
    }
  };

  const handleSendRecommendation = (track: Track) => {
    setTrackToSend(track);
    setSendRecModalVisible(true);
  };

  const loadChartData = async () => {
    if (chartLoading) return; // Prevent multiple simultaneous loads
    
    setChartLoading(true);
    try {
      console.log('Loading chart data with 12-month filtering...');
      // Force fresh data to ensure filtering is applied
      const data = await forceRefreshWithFiltering(token);
      setChartData(data);
      
      // Still load editor's picks from user's Spotify data
      await loadEditorsPicks();
    } catch (error) {
      console.error('Error loading chart data:', error);
      Alert.alert(
        'Chart Data Unavailable',
        'Unable to load chart data. Please check your connection and try again.',
        [
          { text: 'Retry', onPress: () => loadChartData() },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    } finally {
      setChartLoading(false);
    }
  };

  const handleRefreshCharts = async () => {
    setRefreshing(true);
    try {
      console.log('Force refreshing chart data with filtering...');
      const data = await forceRefreshWithFiltering(token);
      setChartData(data);
      Alert.alert('Success', 'Chart data refreshed with 12-month filtering!');
    } catch (error) {
      console.error('Error refreshing chart data:', error);
      Alert.alert('Error', 'Failed to refresh chart data. Please try again.');
    } finally {
      setRefreshing(false);
    }
  };


  const loadEditorsPicks = async () => {
    try {
      // Get user's top tracks from last month
      const response = await fetch('https://api.spotify.com/v1/me/top/tracks?time_range=short_term&limit=50', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.items && data.items.length > 0) {
          const allTopTracks = data.items.map((item: any) => ({
            id: item.id,
            songTitle: item.name,
            songArtists: item.artists?.map((artist: any) => ({ name: artist.name })) || [],
            albumName: item.album?.name || '',
            imageUrl: item.album?.images?.[0]?.url || '',
            previewUrl: item.preview_url || '',
            duration: item.duration_ms || 0,
          }));

          if (allTopTracks.length > 0) {
            // Select 5 random tracks (simulate daily rotation)
            const shuffled = allTopTracks.sort(() => 0.5 - Math.random());
            setEditorsPicks(shuffled.slice(0, 5));
            return;
          }
        }
      }
      
      // If we get here, API failed or returned no data
      throw new Error('API did not return valid data');
    } catch (error) {
      console.error('Error loading editor\'s picks:', error);
      // Fallback to mock data
      const mockTracks = generateMockRecentTracks();
      const shuffled = mockTracks.sort(() => 0.5 - Math.random());
      setEditorsPicks(shuffled.slice(0, 5));
    }
  };

  const loadFullSection = async (sectionTitle: string, tracks: Track[]) => {
    try {
      setSelectedSection({ title: sectionTitle, tracks, playlistId: '' });
      setSectionModalVisible(true);
    } catch (error) {
      console.error('Error loading full section:', error);
    }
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

  const handleSaveRating = async () => {
    if (!selectedTrack || currentRating < 0.5) {
      Alert.alert('Error', 'Please select a rating');
      return;
    }

    try {
      await saveRating(selectedTrack, currentRating, reviewText);
      await loadRatedSongs();
      
      // Update the track ratings for recent tracks display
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

  const handleDeleteRating = async (track: Track) => {
    try {
      await deleteRating(track);
      await loadRatedSongs();
      
      // Remove the rating from track ratings
      const trackKey = `${track.songTitle}-${track.songArtists?.[0]?.name || ''}`;
      setTrackRatings(prev => {
        const updated = { ...prev };
        delete updated[trackKey];
        return updated;
      });
    } catch (error) {
      console.error('Error deleting rating:', error);
    }
  };

  const toggleExpandSong = (songKey: string) => {
    setExpandedSong(expandedSong === songKey ? null : songKey);
  };

  const renderSearchTrack = ({ item }: { item: Track }) => {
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

  const renderRatedSong = ({ item }: { item: RatedSong }) => {
    const songKey = `${item.track.songTitle}-${item.track.songArtists?.[0]?.name || ''}`;
    const isExpanded = expandedSong === songKey;
    
    return (
      <View>
        <Pressable 
          onPress={() => handleTrackPress(item.track)}
          onLongPress={() => toggleExpandSong(songKey)}
        >
          <SongItem 
            track={item.track} 
            rating={item.rating}
            showRating={true}
            showSendButton={true}
            onSendPress={() => handleSendRecommendation(item.track)}
          />
        </Pressable>
        {isExpanded && item.review && (
          <View style={styles.reviewContainer}>
            <Text style={styles.reviewText}>{item.review}</Text>
            <Text style={styles.dateText}>
              Rated on {new Date(item.dateRated).toLocaleDateString()}
            </Text>
          </View>
        )}
      </View>
    );
  };


  const renderExploreSection = (section: { title: string, tracks: Track[], icon: string }) => {
    return (
      <View style={styles.exploreSection}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleContainer}>
            <MaterialIcons name={section.icon as any} size={20} color="#ffffff" />
            <Text style={styles.sectionTitle}>{section.title}</Text>
          </View>
          {section.tracks.length > 0 && (
            <Pressable
              style={styles.viewAllButton}
              onPress={() => loadFullSection(section.title, section.tracks)}
            >
              <Text style={styles.viewAllText}>View All</Text>
              <MaterialIcons name="chevron-right" size={16} color="#1DB954" />
            </Pressable>
          )}
        </View>
        
        {section.tracks.length === 0 ? (
          <View style={styles.sectionEmptyState}>
            <Text style={styles.sectionEmptyText}>No tracks available</Text>
          </View>
        ) : (
          <FlatList
            data={section.tracks.slice(0, 10)} // Show first 10 tracks horizontally
            renderItem={renderSearchTrack}
            keyExtractor={(item, index) => `${section.title}-${index}`}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalList}
            ItemSeparatorComponent={() => <View style={styles.horizontalSeparator} />}
          />
        )}
      </View>
    );
  };

  const renderExploreTab = () => {
    if (chartLoading && !chartData) {
      return (
        <View style={styles.loadingContainer}>
          <MaterialIcons name="music-note" size={60} color="#666" />
          <Text style={styles.loadingTitle}>Loading Charts</Text>
          <Text style={styles.loadingText}>Fetching the latest music charts from Last.fm...</Text>
        </View>
      );
    }

    if (!chartData) {
      return (
        <View style={styles.emptyState}>
          <MaterialIcons name="error-outline" size={80} color="#666" />
          <Text style={styles.emptyTitle}>Charts Unavailable</Text>
          <Text style={styles.emptyMessage}>Unable to load chart data. Please check your connection.</Text>
          <Pressable
            style={styles.retryButton}
            onPress={loadChartData}
          >
            <MaterialIcons name="refresh" size={20} color="#FFFFFF" />
            <Text style={styles.retryButtonText}>Retry</Text>
          </Pressable>
        </View>
      );
    }

    const sections = [
      chartData.globalTop50,
      { title: "Editor's Picks", tracks: editorsPicks, icon: "star", lastUpdated: new Date().toISOString() },
      ...Object.values(chartData.genreSections)
    ];

    return (
      <View style={styles.tabContent}>
        <View style={styles.exploreHeader}>
          <Text style={styles.exploreHeaderText}>
            Last updated: {new Date(chartData.globalTop50.lastUpdated).toLocaleDateString()}
          </Text>
          <Pressable
            style={[styles.refreshButton, refreshing && styles.refreshButtonDisabled]}
            onPress={handleRefreshCharts}
            disabled={refreshing}
          >
            <MaterialIcons 
              name="refresh" 
              size={20} 
              color={refreshing ? "#666" : "#1DB954"} 
            />
            <Text style={[styles.refreshButtonText, refreshing && styles.refreshButtonTextDisabled]}>
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </Text>
          </Pressable>
        </View>
        
        <FlatList
          data={sections.filter(section => section.tracks.length > 0)}
          renderItem={({ item }) => renderExploreSection(item)}
          keyExtractor={(item) => item.title}
          showsVerticalScrollIndicator={false}
          style={styles.exploreList}
          ItemSeparatorComponent={() => <View style={styles.verticalSeparator} />}
        />
      </View>
    );
  };

  const renderRatingsTab = () => (
    <View style={styles.tabContent}>
      <View style={styles.ratingsHeader}>
        <View style={styles.sectionTitleContainer}>
          <MaterialIcons name="star" size={20} color="#ffffff" />
          <Text style={styles.sectionTitle}>Your Ratings ({ratedSongs.length})</Text>
        </View>
        <View style={styles.ratingsControls}>
          <Pressable
            style={styles.refreshRatingsButton}
            onPress={loadRatedSongs}
          >
            <MaterialIcons name="refresh" size={16} color="#1DB954" />
            <Text style={styles.refreshRatingsText}>Refresh</Text>
          </Pressable>
          <View style={styles.sortContainer}>
            <Dropdown
              options={sortOptions}
              selectedValue={sortBy}
              onSelect={setSortBy}
              placeholder="Sort by"
            />
          </View>
        </View>
      </View>

      {ratedSongs.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialIcons name="star-border" size={80} color="#666" />
          <Text style={styles.emptyTitle}>No rated songs yet</Text>
          <Text style={styles.emptyMessage}>Start rating songs to see them here!</Text>
        </View>
      ) : (
        <FlatList
          data={ratedSongs}
          renderItem={renderRatedSong}
          keyExtractor={(item, index) => `rated-${index}`}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          style={styles.ratingsScrollList}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.searchSection}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClear={() => setSearchQuery('')}
          placeholder="Search for songs to rate..."
        />
      </View>

      {/* Tab Switcher */}
      <View style={styles.tabSwitcher}>
        <Pressable
          style={[styles.tabButton, activeTab === 'explore' && styles.activeTabButton]}
          onPress={() => setActiveTab('explore')}
        >
          <Text style={[styles.tabButtonText, activeTab === 'explore' && styles.activeTabButtonText]}>
            Explore
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tabButton, activeTab === 'ratings' && styles.activeTabButton]}
          onPress={() => setActiveTab('ratings')}
        >
          <Text style={[styles.tabButtonText, activeTab === 'ratings' && styles.activeTabButtonText]}>
            Your Ratings
          </Text>
        </Pressable>
      </View>

      {/* Tab Content */}
      <View style={styles.tabContainer}>
        {searchQuery.length > 0 ? (
          // Show search results when searching
          <View style={styles.tabContent}>
            {loading ? (
              <View style={styles.loadingContainer}>
                <MaterialIcons name="search" size={60} color="#666" />
                <Text style={styles.loadingTitle}>Searching...</Text>
                <Text style={styles.loadingText}>Finding songs for "{searchQuery}"</Text>
              </View>
            ) : searchResults.length > 0 ? (
              <FlatList
                data={searchResults}
                renderItem={renderSearchTrack}
                keyExtractor={(item, index) => `search-${index}`}
                ItemSeparatorComponent={() => <View style={styles.separator} />}
                style={styles.ratingsScrollList}
                showsVerticalScrollIndicator={false}
              />
            ) : (
              <View style={styles.emptyState}>
                <MaterialIcons name="search-off" size={80} color="#666" />
                <Text style={styles.emptyTitle}>No results found</Text>
                <Text style={styles.emptyMessage}>
                  No songs found for "{searchQuery}". Try different keywords.
                </Text>
              </View>
            )}
          </View>
        ) : (
          // Show tab content when not searching
          activeTab === 'explore' ? renderExploreTab() : renderRatingsTab()
        )}
      </View>

      {/* Full Section Modal */}
      <Modal
        visible={sectionModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSectionModalVisible(false)}
      >
        <View style={styles.sectionModalOverlay}>
          <View style={styles.sectionModalContent}>
            <View style={styles.sectionModalHeader}>
              <Pressable
                onPress={() => setSectionModalVisible(false)}
                style={styles.sectionModalClose}
              >
                <MaterialIcons name="close" size={24} color="#B3B3B3" />
              </Pressable>
              <Text style={styles.sectionModalTitle}>
                {selectedSection?.title || ''}
              </Text>
              <View style={{ width: 40 }} />
            </View>
            
            {selectedSection && (
              <FlatList
                data={selectedSection.tracks}
                renderItem={renderSearchTrack}
                keyExtractor={(item, index) => `section-${index}`}
                ItemSeparatorComponent={() => <View style={styles.separator} />}
                style={styles.sectionModalList}
                showsVerticalScrollIndicator={false}
              />
            )}
          </View>
        </View>
      </Modal>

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#1e1e1e',
    margin: 16,
    borderRadius: 8,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 6,
  },
  activeTabButton: {
    backgroundColor: '#1DB954',
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#B3B3B3',
  },
  activeTabButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  tabContainer: {
    flex: 1,
  },
  tabContent: {
    flex: 1,
  },
  exploreList: {
    flex: 1,
  },
  exploreSection: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewAllText: {
    fontSize: 14,
    color: '#1DB954',
    fontWeight: '600',
  },
  horizontalList: {
    paddingLeft: 0,
  },
  horizontalSeparator: {
    width: 12,
  },
  verticalSeparator: {
    height: 20,
  },
  ratingsScrollList: {
    flex: 1,
    paddingHorizontal: 16,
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
  tracksContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  tracksList: {
    flex: 1,
  },
  ratingsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  ratingsControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  refreshRatingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 185, 84, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  refreshRatingsText: {
    fontSize: 12,
    color: '#1DB954',
    fontWeight: '600',
  },
  sortContainer: {
    width: 120,
  },
  reviewContainer: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  reviewText: {
    color: '#b3b3b3',
    fontSize: 14,
    fontStyle: 'italic',
    marginBottom: 5,
  },
  dateText: {
    color: '#666',
    fontSize: 12,
  },
  oldLoadingText: {
    color: '#b3b3b3',
    textAlign: 'center',
    padding: 20,
  },
  separator: {
    height: 1,
    backgroundColor: '#333',
    marginVertical: 4,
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
  sectionModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
  },
  sectionModalContent: {
    backgroundColor: '#1e1e1e',
    margin: 20,
    borderRadius: 16,
    flex: 1,
    maxHeight: '90%',
  },
  sectionModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  sectionModalClose: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  sectionModalList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  loadingTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 20,
    marginBottom: 8,
  },
  loadingText: {
    fontSize: 16,
    color: '#B3B3B3',
    textAlign: 'center',
    lineHeight: 24,
  },
  exploreHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  exploreHeaderText: {
    fontSize: 12,
    color: '#888',
    fontStyle: 'italic',
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 185, 84, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  refreshButtonDisabled: {
    backgroundColor: 'rgba(102, 102, 102, 0.1)',
  },
  refreshButtonText: {
    fontSize: 12,
    color: '#1DB954',
    fontWeight: '600',
  },
  refreshButtonTextDisabled: {
    color: '#666',
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1DB954',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    marginTop: 20,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  sectionEmptyState: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  sectionEmptyText: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
  },
});