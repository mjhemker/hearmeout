import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  FlatList,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  Animated,
  Dimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { User, Friendship } from '../utils/database.types';
import { getFriends, searchUsers, sendFriendRequest, getPendingFriendRequests, acceptFriendRequest } from '../utils/friendsApi';
import { fixExistingRecommendations } from '../utils/addSampleFriends';
import { supabase } from '../utils/supabase';

interface FriendSidebarProps {
  visible: boolean;
  onClose: () => void;
  currentUserId: string;
  selectedFriend: User | null;
  onSelectFriend: (friend: User | null) => void;
  refreshTrigger?: number; // Add optional refresh trigger
}

const { width: screenWidth } = Dimensions.get('window');
const sidebarWidth = screenWidth * 0.85;

export default function FriendSidebar({
  visible,
  onClose,
  currentUserId,
  selectedFriend,
  onSelectFriend,
  refreshTrigger,
}: FriendSidebarProps) {
  const [friends, setFriends] = useState<(User & { unreadCount: number })[]>([]);
  const [pendingRequests, setPendingRequests] = useState<(Friendship & { sender: User })[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [friendsSearchQuery, setFriendsSearchQuery] = useState('');
  const [addFriendsQuery, setAddFriendsQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Partial<User>[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const slideAnim = useRef(new Animated.Value(sidebarWidth)).current;

  // Initialize animation state
  useEffect(() => {
    slideAnim.setValue(sidebarWidth);
  }, []);

  useEffect(() => {
    if (visible && currentUserId) {
      loadFriends();
    }
  }, [visible, currentUserId, refreshTrigger]); // Add refreshTrigger to dependencies

  useEffect(() => {
    if (visible && !isModalVisible) {
      setIsModalVisible(true);
      // Reset position to off-screen, then animate in
      slideAnim.setValue(sidebarWidth);
      setTimeout(() => {
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }).start();
      }, 50); // Small delay to ensure modal is rendered
    } else if (!visible && isModalVisible) {
      // Animate out, then hide modal
      Animated.timing(slideAnim, {
        toValue: sidebarWidth,
        duration: 250,
        useNativeDriver: true,
      }).start(() => {
        setIsModalVisible(false);
      });
    }
  }, [visible, isModalVisible]);

  useEffect(() => {
    if (addFriendsQuery.length > 2) {
      performSearch();
    } else {
      setSearchResults([]);
    }
  }, [addFriendsQuery]);

  const loadFriends = async () => {
    if (!currentUserId) return;
    
    setLoading(true);
    try {
      const friendsList = await getFriends(currentUserId);
      setFriends(friendsList);
      
      // Also load pending friend requests
      const pendingList = await getPendingFriendRequests(currentUserId);
      setPendingRequests(pendingList);
    } catch (error) {
      console.error('Error loading friends:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFriends();
    setRefreshing(false);
  };

  const performSearch = async () => {
    setSearchLoading(true);
    try {
      const results = await searchUsers(addFriendsQuery);
      // Filter out current user and existing friends
      const filteredResults = results.filter(
        user => user.id !== currentUserId && 
        !friends.some(friend => friend.id === user.id)
      );
      setSearchResults(filteredResults);
    } catch (error) {
      console.error('Error searching users:', error);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSendFriendRequest = async (friendId: string) => {
    try {
      const success = await sendFriendRequest(currentUserId, friendId);
      if (success) {
        Alert.alert('Success', 'Friend request sent!');
        setAddFriendsQuery('');
        setSearchResults([]);
      } else {
        Alert.alert('Error', 'Failed to send friend request');
      }
    } catch (error) {
      console.error('Error sending friend request:', error);
      Alert.alert('Error', 'Failed to send friend request');
    }
  };


  const handleFixRecommendations = async () => {
    try {
      Alert.alert(
        'Fix Unread Counts',
        'This will fix the unread recommendation counts by updating database records. Continue?',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Fix', 
            onPress: async () => {
              try {
                const success = await fixExistingRecommendations();
                
                if (success) {
                  Alert.alert('Success', 'Unread counts fixed successfully!');
                  loadFriends(); // Refresh the friends list
                } else {
                  Alert.alert('Error', 'Failed to fix unread counts');
                }
              } catch (error) {
                console.error('Error fixing recommendations:', error);
                Alert.alert('Error', 'Failed to fix unread counts');
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('Error in handleFixRecommendations:', error);
      Alert.alert('Error', 'Failed to fix unread counts');
    }
  };

  const handleAcceptFriendRequest = async (requestId: string, senderId: string) => {
    try {
      const success = await acceptFriendRequest(requestId);
      if (success) {
        Alert.alert('Success', 'Friend request accepted!');
        loadFriends(); // Refresh friends and pending requests
      } else {
        Alert.alert('Error', 'Failed to accept friend request');
      }
    } catch (error) {
      console.error('Error accepting friend request:', error);
      Alert.alert('Error', 'Failed to accept friend request');
    }
  };

  const renderFriendItem = ({ item }: { item: User & { unreadCount: number } }) => (
    <Pressable
      style={[
        styles.friendItem,
        selectedFriend?.id === item.id && styles.selectedFriend,
      ]}
      onPress={() => {
        onSelectFriend(item);
        onClose();
      }}
    >
      <View style={styles.friendItemContent}>
        {item.profile_image_url ? (
          <Image source={{ uri: item.profile_image_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.placeholderAvatar]}>
            <MaterialIcons name="person" size={20} color="#666" />
          </View>
        )}
        
        <View style={styles.friendInfo}>
          <Text style={styles.friendName}>{item.display_name}</Text>
          <Text style={styles.lastActivity}>
            {item.unreadCount > 0 ? `${item.unreadCount} new recs` : 'No new recs'}
          </Text>
        </View>
        
        {item.unreadCount > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadCount}>{item.unreadCount}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );

  const renderSearchResult = ({ item }: { item: Partial<User> }) => (
    <View style={styles.searchResultItem}>
      <View style={styles.friendItemContent}>
        {item.profile_image_url ? (
          <Image source={{ uri: item.profile_image_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.placeholderAvatar]}>
            <MaterialIcons name="person" size={20} color="#666" />
          </View>
        )}
        
        <View style={styles.friendInfo}>
          <Text style={styles.friendName}>{item.display_name}</Text>
          <Text style={styles.lastActivity}>@{item.spotify_id}</Text>
        </View>
        
        <Pressable
          style={styles.addButton}
          onPress={() => handleSendFriendRequest(item.id!)}
        >
          <MaterialIcons name="person-add" size={20} color="#1DB954" />
        </Pressable>
      </View>
    </View>
  );

  const renderPendingRequest = ({ item }: { item: Friendship & { sender: User } }) => (
    <View style={styles.pendingRequestItem}>
      <View style={styles.friendItemContent}>
        {item.sender.profile_image_url ? (
          <Image source={{ uri: item.sender.profile_image_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.placeholderAvatar]}>
            <MaterialIcons name="person" size={20} color="#666" />
          </View>
        )}
        
        <View style={styles.friendInfo}>
          <Text style={styles.friendName}>{item.sender.display_name}</Text>
          <Text style={styles.lastActivity}>Sent friend request</Text>
        </View>
        
        <View style={styles.requestActions}>
          <Pressable
            style={styles.acceptButton}
            onPress={() => handleAcceptFriendRequest(item.id, item.sender.id)}
          >
            <MaterialIcons name="check" size={18} color="#FFFFFF" />
          </Pressable>
          <Pressable
            style={styles.declineButton}
            onPress={() => {
              // For now, just ignore/remove - you could implement decline functionality later
              Alert.alert('Decline', 'Decline functionality coming soon');
            }}
          >
            <MaterialIcons name="close" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <Modal
      visible={isModalVisible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Animated.View 
          style={[
            styles.sidebar,
            { transform: [{ translateX: slideAnim }] }
          ]}
        >
          {/* Close Tab/Handle */}
          <Pressable 
            style={styles.closeTab} 
            onPress={onClose}
            android_ripple={{ color: '#333', borderless: true }}
          >
            <MaterialIcons name="chevron-right" size={18} color="#FFFFFF" />
          </Pressable>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Friends</Text>
            <View style={styles.headerButtons}>
              <Pressable
                style={styles.headerButton}
                onPress={() => setShowSearch(!showSearch)}
              >
                <MaterialIcons 
                  name={showSearch ? "close" : "person-add"} 
                  size={24} 
                  color="#1DB954" 
                />
              </Pressable>
              <Pressable style={styles.headerButton} onPress={onClose}>
                <MaterialIcons name="close" size={24} color="#B3B3B3" />
              </Pressable>
            </View>
          </View>

          {/* Add Friends Search Section */}
          {showSearch && (
            <View style={styles.addFriendsSection}>
              <Text style={styles.sectionHeader}>Add New Friends</Text>
              <View style={styles.searchInputContainer}>
                <MaterialIcons name="person-add" size={20} color="#666" style={styles.searchIcon} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search for new friends..."
                  placeholderTextColor="#666"
                  value={addFriendsQuery}
                  onChangeText={setAddFriendsQuery}
                />
              </View>
              
              {searchResults.length > 0 && (
                <FlatList
                  data={searchResults}
                  renderItem={renderSearchResult}
                  keyExtractor={(item) => item.id || ''}
                  style={styles.searchResults}
                />
              )}
            </View>
          )}

          {/* Pending Friend Requests Section */}
          {pendingRequests.length > 0 && (
            <View style={styles.pendingRequestsSection}>
              <Text style={styles.sectionHeader}>Incoming Friend Requests ({pendingRequests.length})</Text>
              <FlatList
                data={pendingRequests}
                renderItem={renderPendingRequest}
                keyExtractor={(item) => item.id}
                style={styles.pendingRequestsList}
                scrollEnabled={false}
              />
            </View>
          )}

          {/* Friends Search Bar - Always visible */}
          <View style={styles.friendsSearchSection}>
            <View style={styles.searchInputContainer}>
              <MaterialIcons name="search" size={20} color="#666" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search friends..."
                placeholderTextColor="#666"
                value={friendsSearchQuery}
                onChangeText={setFriendsSearchQuery}
              />
            </View>
          </View>

          {/* All Friends Option */}
          <Pressable
            style={[
              styles.friendItem,
              !selectedFriend && styles.selectedFriend,
            ]}
            onPress={() => {
              onSelectFriend(null);
              onClose();
            }}
          >
            <View style={styles.friendItemContent}>
              <View style={[styles.avatar, styles.allFriendsAvatar]}>
                <MaterialIcons name="group" size={22} color="#FFFFFF" />
              </View>
              <View style={styles.friendInfo}>
                <Text style={styles.friendName}>All Friends</Text>
                <Text style={styles.lastActivity}>
                  {friends.reduce((sum, friend) => sum + friend.unreadCount, 0)} total recs
                </Text>
              </View>
            </View>
          </Pressable>

          {/* Friends List */}
          <FlatList
            data={friends.filter(friend => 
              friend.display_name.toLowerCase().includes(friendsSearchQuery.toLowerCase())
            )}
            renderItem={renderFriendItem}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            contentContainerStyle={styles.friendsList}
            ListEmptyComponent={() => (
              <View style={styles.emptyState}>
                <MaterialIcons name="group-add" size={48} color="#666" />
                <Text style={styles.emptyTitle}>
                  {friendsSearchQuery ? 'No friends found' : 'No friends yet'}
                </Text>
                <Text style={styles.emptyMessage}>
                  {friendsSearchQuery 
                    ? `No friends matching "${friendsSearchQuery}"`
                    : 'Add friends to start sharing music recommendations!'
                  }
                </Text>
                {!friendsSearchQuery && (
                  <View>
                    <Pressable style={[styles.sampleDataButton, { backgroundColor: '#FF6B00' }]} onPress={handleFixRecommendations}>
                      <MaterialIcons name="build" size={20} color="#FFFFFF" />
                      <Text style={styles.sampleDataButtonText}>Fix Unread Count Issue</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )}
          />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  sidebar: {
    width: '85%',
    backgroundColor: '#121212',
    paddingTop: 60,
    paddingBottom: 20,
    position: 'relative',
    borderLeftWidth: 1,
    borderLeftColor: '#333',
    shadowColor: '#000',
    shadowOffset: {
      width: -2,
      height: 0,
    },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  closeTab: {
    position: 'absolute',
    left: -20,
    top: '50%',
    marginTop: -30, // Half of height (60/2) to center properly
    width: 20,
    height: 60,
    backgroundColor: '#121212',
    justifyContent: 'center',
    alignItems: 'center',
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: -2,
      height: 0,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  headerButton: {
    padding: 4,
  },
  friendsSearchSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  addFriendsSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    backgroundColor: '#1a1a1a',
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#282828',
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    paddingVertical: 12,
  },
  searchResults: {
    maxHeight: 200,
    marginTop: 12,
  },
  searchResultItem: {
    backgroundColor: '#1e1e1e',
    borderRadius: 8,
    marginBottom: 8,
    padding: 12,
  },
  friendsList: {
    flexGrow: 1,
    paddingHorizontal: 20,
  },
  friendItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginVertical: 2,
  },
  selectedFriend: {
    backgroundColor: '#1e1e1e',
  },
  friendItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  placeholderAvatar: {
    backgroundColor: '#404040',
    justifyContent: 'center',
    alignItems: 'center',
  },
  allFriendsAvatar: {
    backgroundColor: '#1DB954',
    justifyContent: 'center',
    alignItems: 'center',
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  lastActivity: {
    fontSize: 14,
    color: '#B3B3B3',
  },
  unreadBadge: {
    backgroundColor: '#1DB954',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: 'center',
  },
  unreadCount: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  addButton: {
    padding: 8,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 14,
    color: '#B3B3B3',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  sampleDataButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1DB954',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  sampleDataButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  pendingRequestsSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    backgroundColor: '#1a1a1a',
  },
  pendingRequestsList: {
    maxHeight: 200,
  },
  pendingRequestItem: {
    backgroundColor: '#252525',
    borderRadius: 8,
    marginBottom: 8,
    padding: 12,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  acceptButton: {
    backgroundColor: '#1DB954',
    borderRadius: 16,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineButton: {
    backgroundColor: '#E22134',
    borderRadius: 16,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});