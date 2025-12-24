import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, Animated } from 'react-native';
import { PanGestureHandler, PanGestureHandlerGestureEvent, State } from 'react-native-gesture-handler';
import { MaterialIcons } from '@expo/vector-icons';
import RecCard from './RecCard';
import { Recommendation, User } from '../utils/database.types';

interface RecommendationStackProps {
  recommendations: (Recommendation & { sender: User })[];
  onSwipeLeft: (rec: Recommendation & { sender: User }) => void; // Remove from stack
  onSwipeRight: (rec: Recommendation & { sender: User }) => void; // Send to back
  onCardPress: (rec: Recommendation & { sender: User }) => void;
  onPlay: (rec: Recommendation) => void;
}

const { width: screenWidth } = Dimensions.get('window');
const cardWidth = screenWidth * 0.9;
const swipeThreshold = cardWidth * 0.3;

export default function RecommendationStack({
  recommendations,
  onSwipeLeft,
  onSwipeRight,
  onCardPress,
  onPlay,
}: RecommendationStackProps) {
  
  // Animation values for top card
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const rotate = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const onGestureEvent = Animated.event(
    [
      {
        nativeEvent: {
          translationX: translateX,
          translationY: translateY,
        },
      },
    ],
    { useNativeDriver: true }
  );

  const onHandlerStateChange = (event: PanGestureHandlerGestureEvent) => {
    if (event.nativeEvent.state === State.END) {
      const { translationX: tx } = event.nativeEvent;
      
      if (Math.abs(tx) > swipeThreshold) {
        // Swipe detected
        const direction = tx > 0 ? 'right' : 'left';
        animateCardOut(direction);
      } else {
        // Return to center
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
        
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
        
        Animated.spring(rotate, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      }
    }
  };

  const animateCardOut = (direction: 'left' | 'right') => {
    const toValueX = direction === 'right' ? screenWidth : -screenWidth;
    
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: toValueX,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(rotate, {
        toValue: direction === 'right' ? 0.3 : -0.3,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Handle swipe completion
      const currentRec = recommendations[0]; // Always work with first card
      if (currentRec) {
        if (direction === 'right') {
          onSwipeRight(currentRec);
        } else {
          onSwipeLeft(currentRec);
        }
      }
      
      // Reset animations - don't increment index since parent handles array changes
      translateX.setValue(0);
      translateY.setValue(0);
      rotate.setValue(0);
      opacity.setValue(1);
    });
  };

  // Update rotation based on horizontal movement
  React.useEffect(() => {
    const listener = translateX.addListener(({ value }) => {
      const rotateValue = value / screenWidth * 0.3;
      rotate.setValue(rotateValue);
    });

    return () => translateX.removeListener(listener);
  }, [translateX, rotate]);

  // Reset animations when recommendations array changes (for cycling)
  React.useEffect(() => {
    translateX.setValue(0);
    translateY.setValue(0);
    rotate.setValue(0);
    opacity.setValue(1);
  }, [recommendations.length > 0 ? recommendations[0]?.id : null]); // Only reset when top card changes

  if (!recommendations.length) {
    return null;
  }

  const visibleCards = recommendations.slice(0, 3); // Always show first 3 cards

  return (
    <View style={styles.container}>
      {visibleCards.map((rec, index) => {
        const isTopCard = index === 0;
        const cardScale = 1 - index * 0.05;
        const cardOpacity = 1 - index * 0.3;
        const cardTranslateY = index * 8;
        const cardTranslateX = index * 4;

        const cardStyle = isTopCard
          ? {
              transform: [
                { translateX },
                { translateY },
                { rotate: rotate.interpolate({
                    inputRange: [-1, 1],
                    outputRange: ['-30deg', '30deg'],
                  })
                },
                { scale: cardScale },
              ],
              opacity,
              zIndex: 3 - index,
            }
          : {
              transform: [
                { translateX: cardTranslateX },
                { translateY: cardTranslateY },
                { scale: cardScale },
              ],
              opacity: cardOpacity,
              zIndex: 3 - index,
            };

        return (
          <Animated.View
            key={rec.id}
            style={[styles.cardContainer, cardStyle]}
            pointerEvents={isTopCard ? 'auto' : 'none'}
          >
            {isTopCard ? (
              <PanGestureHandler
                onGestureEvent={onGestureEvent}
                onHandlerStateChange={onHandlerStateChange}
              >
                <Animated.View>
                  <RecCard
                    recommendation={rec}
                    onPress={() => onCardPress(rec)}
                    onPlay={() => onPlay(rec)}
                  />
                </Animated.View>
              </PanGestureHandler>
            ) : (
              <RecCard
                recommendation={rec}
                onPress={() => onCardPress(rec)}
                onPlay={() => onPlay(rec)}
              />
            )}
          </Animated.View>
        );
      })}
      
      {/* Swipe indicators */}
      <Animated.View
        style={[
          styles.swipeIndicator,
          styles.leftIndicator,
          {
            opacity: translateX.interpolate({
              inputRange: [-swipeThreshold, 0],
              outputRange: [1, 0],
              extrapolate: 'clamp',
            }),
          },
        ]}
      >
        <MaterialIcons name="delete" size={36} color="#FF4444" />
        <Text style={styles.swipeText}>Remove</Text>
      </Animated.View>
      
      <Animated.View
        style={[
          styles.swipeIndicator,
          styles.rightIndicator,
          {
            opacity: translateX.interpolate({
              inputRange: [0, swipeThreshold],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
          },
        ]}
      >
        <MaterialIcons name="favorite" size={36} color="#1DB954" />
        <Text style={styles.swipeText}>Add to Playlist</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  cardContainer: {
    position: 'absolute',
  },
  swipeIndicator: {
    position: 'absolute',
    top: '50%',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 20,
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
    marginTop: -40,
  },
  swipeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 4,
  },
  leftIndicator: {
    left: 40,
  },
  rightIndicator: {
    right: 40,
  },
});