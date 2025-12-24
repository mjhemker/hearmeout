import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, ScrollView, Image, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCurrentUser, updateUserPlaylistId } from '../utils/friendsApi';
import { createPlaylist } from '../utils/apiOptions';
import { removeAllSampleData } from '../utils/addSampleFriends';

interface ProfileSettingsScreenProps {
  token: string;
  onSignOut: () => void;
  onGoBack: () => void;
}

export default function ProfileSettingsScreen({ token, onSignOut, onGoBack }: ProfileSettingsScreenProps) {
  const [user, setUser] = useState<any>(null);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadUserData();
  }, [token]);

  const loadUserData = async () => {
    try {
      // Get Spotify user data
      const response = await fetch('https://api.spotify.com/v1/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const spotifyUser = await response.json();
        
        // Get user from database
        const dbUser = await getCurrentUser(spotifyUser.id);
        
        setUser({ ...spotifyUser, ...dbUser });
        setDisplayName(dbUser?.display_name || spotifyUser.display_name || spotifyUser.id);
        setEmail(dbUser?.email || spotifyUser.email || `${spotifyUser.id}@spotify.com`);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const handleGenerateNewPlaylist = async () => {
    if (!user?.id) {
      Alert.alert('Error', 'User not found');
      return;
    }

    Alert.alert(
      'Generate New Recommendations Playlist',
      'This will create a new "Liked Recommendations" playlist. Your current playlist will remain unchanged.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Create New Playlist', 
          style: 'default',
          onPress: async () => {
            setLoading(true);
            try {
              const newPlaylistId = await createPlaylist(
                token, 
                user.id, 
                'Liked Recommendations', 
                'Songs I liked from friend recommendations'
              );
              
              if (newPlaylistId) {
                const success = await updateUserPlaylistId(user.id, newPlaylistId);
                if (success) {
                  Alert.alert(
                    'Success', 
                    'New "Liked Recommendations" playlist created and linked to your account!'
                  );
                  loadUserData(); // Refresh user data
                } else {
                  Alert.alert('Error', 'Failed to link new playlist to your account');
                }
              } else {
                Alert.alert('Error', 'Failed to create new playlist');
              }
            } catch (error) {
              console.error('Error creating playlist:', error);
              Alert.alert('Error', 'Failed to create new playlist');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Sign Out', 
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.multiRemove([
                '@spotify_token',
                '@spotify_refresh_token',
                '@token_expiry'
              ]);
              onSignOut();
            } catch (error) {
              console.error('Error signing out:', error);
            }
          }
        }
      ]
    );
  };

  const clearCache = async () => {
    Alert.alert(
      'Clear Cache',
      'This will clear all cached data including chart data and force refresh on next load.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Clear Cache', 
          style: 'destructive',
          onPress: async () => {
            try {
              const keys = await AsyncStorage.getAllKeys();
              const cacheKeys = keys.filter(key => 
                key.includes('cache') || 
                key.includes('chart') || 
                key.includes('rating')
              );
              await AsyncStorage.multiRemove(cacheKeys);
              Alert.alert('Success', 'Cache cleared successfully');
            } catch (error) {
              console.error('Error clearing cache:', error);
              Alert.alert('Error', 'Failed to clear cache');
            }
          }
        }
      ]
    );
  };

  const cleanupSampleData = async () => {
    Alert.alert(
      'Remove Sample Data',
      'This will permanently delete all sample users (Alice, Bob, Carol, David) and their recommendations from the database. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Remove All Sample Data', 
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const success = await removeAllSampleData();
              if (success) {
                Alert.alert('Success', 'All sample data has been removed from the database.');
              } else {
                Alert.alert('Error', 'Failed to remove sample data. Check logs for details.');
              }
            } catch (error) {
              console.error('Error removing sample data:', error);
              Alert.alert('Error', 'Failed to remove sample data');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onGoBack} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color="#ffffff" />
        </Pressable>
        <Text style={styles.title}>Profile Settings</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content}>
        {/* Profile Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Profile Information</Text>
          
          <View style={styles.profileInfo}>
            {user?.images?.[0]?.url && (
              <Image source={{ uri: user.images[0].url }} style={styles.profileImage} />
            )}
            <View style={styles.profileDetails}>
              <Text style={styles.profileName}>{displayName}</Text>
              <Text style={styles.profileEmail}>{email}</Text>
              <Text style={styles.spotifyId}>Spotify ID: {user?.id}</Text>
            </View>
          </View>
        </View>

        {/* Playlist Management Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Playlist Management</Text>
          
          <View style={styles.playlistInfo}>
            <View style={styles.playlistDetails}>
              <Text style={styles.playlistLabel}>Current Recommendations Playlist:</Text>
              <Text style={styles.playlistId}>
                {user?.liked_recommendations_playlist_id || 'Not set'}
              </Text>
            </View>
          </View>

          <Pressable 
            style={[styles.button, styles.primaryButton, loading && styles.disabledButton]} 
            onPress={handleGenerateNewPlaylist}
            disabled={loading}
          >
            <MaterialIcons name="playlist-add" size={20} color="#ffffff" />
            <Text style={styles.buttonText}>
              {loading ? 'Creating...' : 'Generate New Recs Playlist'}
            </Text>
          </Pressable>
          
          <Text style={styles.helpText}>
            Creates a new "Liked Recommendations" playlist and updates your account to use it for saving liked songs from friends.
          </Text>
        </View>

        {/* App Settings Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Settings</Text>
          
          <Pressable style={[styles.button, styles.secondaryButton]} onPress={clearCache}>
            <MaterialIcons name="clear-all" size={20} color="#ffffff" />
            <Text style={styles.buttonText}>Clear Cache</Text>
          </Pressable>
          
          <Pressable 
            style={[styles.button, styles.warningButton, loading && styles.disabledButton]} 
            onPress={cleanupSampleData}
            disabled={loading}
          >
            <MaterialIcons name="delete-sweep" size={20} color="#ffffff" />
            <Text style={styles.buttonText}>Remove All Sample Data</Text>
          </Pressable>
        </View>

        {/* Account Actions Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          
          <Pressable style={[styles.button, styles.dangerButton]} onPress={handleSignOut}>
            <MaterialIcons name="logout" size={20} color="#ffffff" />
            <Text style={styles.buttonText}>Sign Out</Text>
          </Pressable>
        </View>
      </ScrollView>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 15,
  },
  profileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    padding: 20,
    borderRadius: 12,
  },
  profileImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 15,
  },
  profileDetails: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  profileEmail: {
    fontSize: 14,
    color: '#b3b3b3',
    marginBottom: 2,
  },
  spotifyId: {
    fontSize: 12,
    color: '#888',
    fontFamily: 'monospace',
  },
  playlistInfo: {
    backgroundColor: '#1e1e1e',
    padding: 20,
    borderRadius: 12,
    marginBottom: 15,
  },
  playlistDetails: {
    gap: 8,
  },
  playlistLabel: {
    fontSize: 14,
    color: '#b3b3b3',
  },
  playlistId: {
    fontSize: 16,
    color: '#ffffff',
    fontFamily: 'monospace',
    backgroundColor: '#2a2a2a',
    padding: 10,
    borderRadius: 6,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 10,
    gap: 10,
    marginBottom: 10,
  },
  primaryButton: {
    backgroundColor: '#1DB954',
  },
  secondaryButton: {
    backgroundColor: '#2a2a2a',
  },
  dangerButton: {
    backgroundColor: '#dc3545',
  },
  warningButton: {
    backgroundColor: '#ff8c00',
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  helpText: {
    fontSize: 12,
    color: '#888',
    fontStyle: 'italic',
    marginTop: 5,
  },
});