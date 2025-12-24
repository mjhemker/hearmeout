import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  Modal,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Track } from '../utils/types';
import { User } from '../utils/database.types';
import { getFriends, sendRecommendation } from '../utils/friendsApi';

interface NewSendRecModalProps {
  visible: boolean;
  onClose: () => void;
  track: Track | null;
  currentUserId: string;
}

export default function NewSendRecModal({
  visible,
  onClose,
  track,
  currentUserId,
}: NewSendRecModalProps) {
  const [friends, setFriends] = useState<User[]>([]);
  const [selectedFriends, setSelectedFriends] = useState<User[]>([]);
  const [message, setMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [step, setStep] = useState<'friends' | 'message'>('friends');
  const [sending, setSending] = useState(false);

  // Load friends when modal opens
  useEffect(() => {
    if (visible && currentUserId) {
      loadFriends();
      setSelectedFriends([]);
      setMessage('');
      setSearchQuery('');
      setStep('friends');
    }
  }, [visible, currentUserId]);

  const loadFriends = async () => {
    try {
      console.log('Loading friends for user:', currentUserId);
      const friendsList = await getFriends(currentUserId);
      console.log('Loaded friends:', friendsList.length, friendsList);
      setFriends(friendsList);
    } catch (error) {
      console.error('Error loading friends:', error);
      setFriends([]);
    }
  };

  const filteredFriends = friends.filter(friend =>
    friend.display_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleFriendSelection = (friend: User) => {
    setSelectedFriends(prev => {
      const isSelected = prev.some(f => f.id === friend.id);
      if (isSelected) {
        return prev.filter(f => f.id !== friend.id);
      } else {
        return [...prev, friend];
      }
    });
  };

  const handleNext = () => {
    if (selectedFriends.length === 0) return;
    setStep('message');
  };

  const handleSend = async () => {
    if (!track || selectedFriends.length === 0) return;

    setSending(true);
    try {
      const promises = selectedFriends.map(friend =>
        sendRecommendation({
          senderId: currentUserId,
          receiverId: friend.id,
          spotifyTrackId: track.id,
          spotifyAlbumId: '',
          type: 'track',
          trackName: track.songTitle,
          artistName: track.songArtists?.map(a => a.name).join(', ') || '',
          albumName: track.albumName || '',
          albumArtUrl: track.imageUrl || '',
          previewUrl: track.previewUrl || '',
          message: message.trim(),
        })
      );

      await Promise.all(promises);
      Alert.alert('Success!', `Recommendation sent to ${selectedFriends.length} friend${selectedFriends.length === 1 ? '' : 's'}`);
      onClose();
    } catch (error) {
      console.error('Error sending recommendations:', error);
      Alert.alert('Error', 'Failed to send recommendations. Please try again.');
    } finally {
      setSending(false);
    }
  };

  if (!track) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          {/* Header */}
          <View style={styles.header}>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <MaterialIcons name="close" size={24} color="#B3B3B3" />
            </Pressable>
            <Text style={styles.title}>Send Recommendation</Text>
            <View style={{ width: 40 }} />
          </View>

          {/* Track Info */}
          <View style={styles.trackSection}>
            {track.imageUrl ? (
              <Image 
                source={{ uri: track.imageUrl }} 
                style={styles.albumArt}
              />
            ) : (
              <View style={[styles.albumArt, { justifyContent: 'center', alignItems: 'center' }]}>
                <MaterialIcons name="music-note" size={30} color="#666" />
              </View>
            )}
            <View style={styles.trackInfo}>
              <Text style={styles.trackName} numberOfLines={1}>{track.songTitle}</Text>
              <Text style={styles.artistName} numberOfLines={1}>
                {track.songArtists?.map(a => a.name).join(', ')}
              </Text>
              <Text style={styles.albumName} numberOfLines={1}>{track.albumName}</Text>
            </View>
          </View>

          {step === 'friends' ? (
            <View style={styles.content}>
              {/* Friends Selection */}
              <Text style={styles.sectionTitle}>Select Friends</Text>
              <Text style={styles.sectionSubtitle}>Choose who to send this recommendation to</Text>

              {/* Search Bar - Always show */}
              <View style={styles.searchContainer}>
                <MaterialIcons name="search" size={20} color="#999" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search friends..."
                  placeholderTextColor="#999"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                  <Pressable onPress={() => setSearchQuery('')}>
                    <MaterialIcons name="clear" size={20} color="#999" />
                  </Pressable>
                )}
              </View>

              {/* Friends Section - Always show this container */}
              <View style={styles.friendsSection}>
                <Text style={styles.friendsCount}>
                  {friends.length === 0 
                    ? 'No friends added yet' 
                    : `${filteredFriends.length} friend${filteredFriends.length === 1 ? '' : 's'} available`
                  }
                </Text>
                
                <View style={styles.friendsListContainer}>
                  {friends.length === 0 ? (
                    <View style={styles.emptyState}>
                      <MaterialIcons name="group-add" size={64} color="#666" />
                      <Text style={styles.emptyTitle}>Add Friends to Send Recs!</Text>
                      <Text style={styles.emptySubtitle}>
                        You need to add friends before you can send recommendations.
                      </Text>
                      <Text style={styles.emptyHint}>
                        Go to the Friends tab to add friends.
                      </Text>
                    </View>
                  ) : filteredFriends.length === 0 && searchQuery ? (
                    <View style={styles.emptyState}>
                      <MaterialIcons name="search-off" size={48} color="#666" />
                      <Text style={styles.emptyTitle}>No friends found</Text>
                      <Text style={styles.emptySubtitle}>No friends match "{searchQuery}"</Text>
                    </View>
                  ) : (
                    <ScrollView style={styles.friendsList} showsVerticalScrollIndicator={false}>
                      {filteredFriends.map(friend => (
                        <Pressable
                          key={friend.id}
                          style={[
                            styles.friendItem,
                            selectedFriends.some(f => f.id === friend.id) && styles.selectedFriend
                          ]}
                          onPress={() => toggleFriendSelection(friend)}
                        >
                          <View style={styles.friendContent}>
                            <View style={styles.friendAvatar}>
                              <MaterialIcons name="person" size={24} color="#666" />
                            </View>
                            <View style={styles.friendDetails}>
                              <Text style={styles.friendName}>{friend.display_name}</Text>
                              <Text style={styles.friendMeta}>Tap to select</Text>
                            </View>
                            {selectedFriends.some(f => f.id === friend.id) && (
                              <MaterialIcons name="check-circle" size={24} color="#1DB954" />
                            )}
                          </View>
                        </Pressable>
                      ))}
                    </ScrollView>
                  )}
                </View>
              </View>

              {/* Selected Count */}
              {selectedFriends.length > 0 && (
                <View style={styles.selectionInfo}>
                  <Text style={styles.selectionText}>
                    {selectedFriends.length} friend{selectedFriends.length === 1 ? '' : 's'} selected
                  </Text>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.content}>
              {/* Message Step */}
              <Text style={styles.sectionTitle}>Add a Message</Text>
              <Text style={styles.sectionSubtitle}>Tell your friends why you love this track</Text>

              <View style={styles.messageSection}>
                <TextInput
                  style={styles.messageInput}
                  placeholder="This song is amazing because..."
                  placeholderTextColor="#999"
                  value={message}
                  onChangeText={setMessage}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              </View>

              <View style={styles.recipientsList}>
                <Text style={styles.recipientsTitle}>Sending to:</Text>
                {selectedFriends.map(friend => (
                  <View key={friend.id} style={styles.recipientItem}>
                    <MaterialIcons name="person" size={16} color="#1DB954" />
                    <Text style={styles.recipientName}>{friend.display_name}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Footer */}
          <View style={styles.footer}>
            {step === 'friends' ? (
              <Pressable
                style={[
                  styles.nextButton,
                  selectedFriends.length === 0 && styles.disabledButton
                ]}
                onPress={handleNext}
                disabled={selectedFriends.length === 0}
              >
                <Text style={[
                  styles.nextButtonText,
                  selectedFriends.length === 0 && styles.disabledButtonText
                ]}>
                  Next
                </Text>
              </Pressable>
            ) : (
              <View style={styles.messageButtons}>
                <Pressable style={styles.backButton} onPress={() => setStep('friends')}>
                  <Text style={styles.backButtonText}>Back</Text>
                </Pressable>
                <Pressable
                  style={[styles.sendButton, sending && styles.disabledButton]}
                  onPress={handleSend}
                  disabled={sending}
                >
                  <Text style={styles.sendButtonText}>
                    {sending ? 'Sending...' : 'Send'}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modal: {
    backgroundColor: '#1e1e1e',
    borderRadius: 16,
    width: '100%',
    height: '90%',
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  trackSection: {
    flexDirection: 'row',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    flexShrink: 0,
  },
  albumArt: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 16,
    backgroundColor: '#333',
  },
  trackInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  trackName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  artistName: {
    fontSize: 14,
    color: '#B3B3B3',
    marginBottom: 2,
  },
  albumName: {
    fontSize: 12,
    color: '#888',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#B3B3B3',
    marginBottom: 20,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#333',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#555',
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    marginLeft: 12,
    minHeight: 20,
  },
  friendsSection: {
    flex: 1,
  },
  friendsCount: {
    fontSize: 14,
    color: '#B3B3B3',
    marginBottom: 12,
  },
  friendsListContainer: {
    flex: 1,
    backgroundColor: '#0f0f0f',
    borderRadius: 8,
    minHeight: 200,
  },
  friendsList: {
    flex: 1,
    padding: 8,
  },
  friendItem: {
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
  },
  selectedFriend: {
    backgroundColor: '#1DB954',
  },
  friendContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  friendAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#404040',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  friendDetails: {
    flex: 1,
  },
  friendName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  friendMeta: {
    fontSize: 12,
    color: '#B3B3B3',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#B3B3B3',
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyHint: {
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  selectionInfo: {
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
  },
  selectionText: {
    fontSize: 14,
    color: '#1DB954',
    fontWeight: '600',
    textAlign: 'center',
  },
  messageSection: {
    flex: 1,
  },
  messageInput: {
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    padding: 16,
    color: '#FFFFFF',
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  recipientsList: {
    marginTop: 20,
  },
  recipientsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  recipientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  recipientName: {
    fontSize: 14,
    color: '#B3B3B3',
    marginLeft: 8,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#333',
    flexShrink: 0,
  },
  nextButton: {
    backgroundColor: '#1DB954',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  disabledButton: {
    backgroundColor: '#404040',
  },
  disabledButtonText: {
    color: '#666',
  },
  messageButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  backButton: {
    flex: 1,
    backgroundColor: '#404040',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  sendButton: {
    flex: 2,
    backgroundColor: '#1DB954',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});