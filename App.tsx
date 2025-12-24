import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Image,
  StatusBar,
} from "react-native";
import { SafeAreaView, SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as WebBrowser from "expo-web-browser";
import { MaterialIcons } from '@expo/vector-icons';

import { useSpotifyAuth } from "./utils/useSpotifyAuth";
import RecsScreen from "./screens/RecsScreen";
import RatingsScreen from "./screens/RatingsScreen";
import ProfileScreen from "./screens/ProfileScreen";

WebBrowser.maybeCompleteAuthSession();

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'Recs' | 'Ratings' | 'Profile'>('Recs');
  const { authResponse, getSpotifyAuth } = useSpotifyAuth();

  useEffect(() => {
    if (authResponse) {
      console.log("authResponse:", JSON.stringify(authResponse, null, 2));
      const accessToken = authResponse.access_token;
      setToken(accessToken);
    }
  }, [authResponse]);

  const renderScreens = () => {
    if (!token) return null;
    
    return (
      <>
        <View style={[styles.screen, activeTab === 'Recs' ? styles.activeScreen : styles.hiddenScreen]}>
          <RecsScreen token={token} />
        </View>
        <View style={[styles.screen, activeTab === 'Ratings' ? styles.activeScreen : styles.hiddenScreen]}>
          <RatingsScreen token={token} />
        </View>
        <View style={[styles.screen, activeTab === 'Profile' ? styles.activeScreen : styles.hiddenScreen]}>
          <ProfileScreen token={token} onSignOut={() => setToken(null)} />
        </View>
      </>
    );
  };

  let content = null;
  if (!token) {
    content = (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.authContainer}>
          <View style={styles.titleContainer}>
            <Text style={styles.appTitle}>Welcome to HearMeOut</Text>
            <Text style={styles.appSubtitle}>Rate, discover, and track your music journey</Text>
          </View>
          <Pressable style={styles.authButton} onPress={() => getSpotifyAuth()}>
            <Image
              source={require("./assets/spotify-logo.png")}
              style={styles.authButtonIcon}
            />
            <Text style={styles.authButtonText}>Connect with Spotify</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  } else {
    content = (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.screenContainer}>
          {renderScreens()}
        </View>
        <View style={styles.tabBar}>
          <Pressable
            style={[styles.tab, activeTab === 'Recs' && styles.activeTab]}
            onPress={() => setActiveTab('Recs')}
          >
            <MaterialIcons
              name="music-note"
              size={24}
              color={activeTab === 'Recs' ? '#1DB954' : '#b3b3b3'}
            />
            <Text style={[styles.tabText, activeTab === 'Recs' && styles.activeTabText]}>
              Recs
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, activeTab === 'Ratings' && styles.activeTab]}
            onPress={() => setActiveTab('Ratings')}
          >
            <MaterialIcons
              name="star"
              size={24}
              color={activeTab === 'Ratings' ? '#1DB954' : '#b3b3b3'}
            />
            <Text style={[styles.tabText, activeTab === 'Ratings' && styles.activeTabText]}>
              Ratings
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, activeTab === 'Profile' && styles.activeTab]}
            onPress={() => setActiveTab('Profile')}
          >
            <MaterialIcons
              name="person"
              size={24}
              color={activeTab === 'Profile' ? '#1DB954' : '#b3b3b3'}
            />
            <Text style={[styles.tabText, activeTab === 'Profile' && styles.activeTabText]}>
              Profile
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {content}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121212",
    justifyContent: "center",
    alignItems: "center",
  },
  authContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  titleContainer: {
    alignItems: "center",
    marginBottom: 60,
  },
  appTitle: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 12,
  },
  appSubtitle: {
    fontSize: 16,
    color: "#b3b3b3",
    textAlign: "center",
    lineHeight: 22,
  },
  authButton: {
    flexDirection: "row",
    gap: 5,
    borderRadius: 40,
    padding: 12,
    backgroundColor: "#1DB954",
    alignItems: "center",
    justifyContent: "center",
  },
  authButtonText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#FFFFFF",
    textTransform: "uppercase",
    textAlign: "center",
  },
  authButtonIcon: {
    height: 15,
    width: 15,
  },
  screenContainer: {
    flex: 1,
    width: '100%',
    position: 'relative',
  },
  screen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  activeScreen: {
    opacity: 1,
    zIndex: 1,
  },
  hiddenScreen: {
    opacity: 0,
    zIndex: 0,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#121212',
    borderTopWidth: 1,
    borderTopColor: '#333',
    paddingBottom: 20,
    paddingTop: 10,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  activeTab: {
    backgroundColor: 'transparent',
  },
  tabText: {
    fontSize: 11,
    color: '#b3b3b3',
    fontWeight: '500',
    marginTop: 4,
    textAlign: 'center',
  },
  activeTabText: {
    color: '#1DB954',
    fontWeight: 'bold',
  },
});