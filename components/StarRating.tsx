import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { clamp } from 'lodash';

interface StarRatingProps {
  rating: number;
  onRatingChange?: (rating: number) => void;
  readonly?: boolean;
  size?: number;
}

export default function StarRating({ rating, onRatingChange, readonly = false, size = 20 }: StarRatingProps) {
  const handleStarPress = (starPosition: number) => {
    if (readonly || !onRatingChange) return;

    // New cycling behavior: full -> half -> empty -> full
    let newRating: number;
    if (rating === starPosition) {
      // Full star clicked: change to half star
      newRating = starPosition - 0.5;
    } else if (rating === starPosition - 0.5) {
      // Half star clicked: remove star (go to previous full star)
      newRating = starPosition - 1;
    } else {
      // Empty or lower rating: set to full star
      newRating = starPosition;
    }
    
    // Use lodash clamp to ensure rating stays within valid bounds
    const clampedRating = clamp(newRating, 0, 5);
    onRatingChange(clampedRating);
  };

  const renderStar = (starPosition: number) => {
    let iconName: 'star' | 'star-half' | 'star-border' = 'star-border';
    let iconColor = '#666';
    
    if (rating >= starPosition) {
      iconName = 'star';
      iconColor = '#FFD700';
    } else if (rating >= starPosition - 0.5) {
      iconName = 'star-half';
      iconColor = '#FFD700';
    }

    return (
      <Pressable
        key={starPosition}
        onPress={() => handleStarPress(starPosition)}
        style={[styles.starContainer, { opacity: readonly ? 1 : 0.8 }]}
        disabled={readonly}
      >
        <MaterialIcons
          name={iconName}
          size={size}
          color={iconColor}
        />
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      {[1, 2, 3, 4, 5].map((star) => renderStar(star))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  starContainer: {
    marginHorizontal: 1,
    padding: 2,
  },
});