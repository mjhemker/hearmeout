import { supabase } from './supabase';

export const addSampleFriends = async (currentUserSpotifyId: string): Promise<boolean> => {
  try {
    console.log('Adding sample friends for user:', currentUserSpotifyId);
    
    // Get current user's ID
    const { data: currentUser, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('spotify_id', currentUserSpotifyId)
      .single();

    if (userError || !currentUser) {
      console.error('Current user not found:', userError);
      return false;
    }

    // Get sample users (Alice, Bob, Carol, David)
    const { data: sampleUsers, error: sampleError } = await supabase
      .from('users')
      .select('id, spotify_id, display_name')
      .in('spotify_id', ['user1', 'user2', 'user3', 'user4']);

    if (sampleError || !sampleUsers) {
      console.error('Sample users not found:', sampleError);
      return false;
    }

    console.log('Found sample users:', sampleUsers);

    // Create friendships with sample users
    const friendships = sampleUsers
      .filter(user => user.spotify_id !== currentUserSpotifyId) // Don't friend yourself
      .map(user => ({
        user_id: currentUser.id,
        friend_id: user.id,
        status: 'accepted' as const
      }));

    if (friendships.length === 0) {
      console.log('No sample users to add as friends');
      return false;
    }

    // Insert friendships (use upsert to avoid duplicates)
    const { error: friendshipError } = await supabase
      .from('friendships')
      .upsert(friendships, { 
        onConflict: 'user_id,friend_id',
        ignoreDuplicates: true 
      });

    if (friendshipError) {
      console.error('Error creating friendships:', friendshipError);
      return false;
    }

    console.log(`Successfully added ${friendships.length} sample friends!`);
    return true;
  } catch (error) {
    console.error('Error in addSampleFriends:', error);
    return false;
  }
};

// Helper function to create sample recommendations too
export const addSampleRecommendations = async (currentUserSpotifyId: string): Promise<boolean> => {
  try {
    console.log('Adding sample recommendations...');
    
    // Get current user
    const { data: currentUser } = await supabase
      .from('users')
      .select('id')
      .eq('spotify_id', currentUserSpotifyId)
      .single();

    if (!currentUser) return false;

    // Get Alice and Bob (user1 and user2)
    const { data: sampleUsers } = await supabase
      .from('users')
      .select('id, spotify_id')
      .in('spotify_id', ['user1', 'user2']);

    if (!sampleUsers || sampleUsers.length < 2) return false;

    const alice = sampleUsers.find(u => u.spotify_id === 'user1');
    const bob = sampleUsers.find(u => u.spotify_id === 'user2');

    if (!alice || !bob) return false;

    // Create sample recommendations from Alice and Bob to current user
    const sampleRecs = [
      {
        sender_id: alice.id,
        receiver_id: currentUser.id,
        spotify_track_id: '4Dvkj6JhhA12EX05fT7y2e', // As It Was - Harry Styles
        type: 'track' as const,
        track_name: 'As It Was',
        artist_name: 'Harry Styles',
        album_name: 'Harry\'s House',
        album_art_url: 'https://i.scdn.co/image/ab67616d0000b2732e8ed79e177ff6011076f5f0',
        message: 'This song is such a vibe! Perfect for your taste 🎵',
        listened: false
      },
      {
        sender_id: bob.id,
        receiver_id: currentUser.id,
        spotify_track_id: '0V3wPSX9ygBnCm8psDIegu', // Anti-Hero - Taylor Swift
        type: 'track' as const,
        track_name: 'Anti-Hero',
        artist_name: 'Taylor Swift',
        album_name: 'Midnights',
        album_art_url: 'https://i.scdn.co/image/ab67616d0000b273bb54dde68cd23e2a268ae0f5',
        message: 'You have to listen to this! It\'s been stuck in my head for days 🔥',
        listened: false
      },
      {
        sender_id: alice.id,
        receiver_id: currentUser.id,
        spotify_track_id: '0yLdNVWF3Srea0uzk55zFn', // Flowers - Miley Cyrus
        type: 'track' as const,
        track_name: 'Flowers',
        artist_name: 'Miley Cyrus',
        album_name: 'Endless Summer Vacation',
        album_art_url: 'https://i.scdn.co/image/ab67616d0000b273f4c7e5cb08c54b26b1b64a82',
        message: 'Perfect breakup anthem! 💪',
        listened: false
      }
    ];

    const { error } = await supabase
      .from('recommendations')
      .insert(sampleRecs);

    if (error) {
      console.error('Error creating sample recommendations:', error);
      return false;
    }

    console.log('Successfully added sample recommendations!');
    return true;
  } catch (error) {
    console.error('Error in addSampleRecommendations:', error);
    return false;
  }
};

// Helper function to fix existing recommendations with null listened values
export const fixExistingRecommendations = async (): Promise<boolean> => {
  try {
    console.log('Fixing existing recommendations...');
    
    // Update all recommendations where listened is null to be false
    const { error } = await supabase
      .from('recommendations')
      .update({ listened: false })
      .is('listened', null);

    if (error) {
      console.error('Error fixing recommendations:', error);
      return false;
    }

    console.log('Existing recommendations fixed successfully');
    return true;
  } catch (error) {
    console.error('Error in fixExistingRecommendations:', error);
    return false;
  }
};

// Function to remove all sample data from the database
export const removeAllSampleData = async (): Promise<boolean> => {
  try {
    console.log('Removing all sample data...');
    
    // Get sample user IDs first
    const { data: sampleUsers, error: userError } = await supabase
      .from('users')
      .select('id')
      .in('spotify_id', ['user1', 'user2', 'user3', 'user4']);

    if (userError) {
      console.error('Error fetching sample users:', userError);
      return false;
    }

    if (!sampleUsers || sampleUsers.length === 0) {
      console.log('No sample users found');
      return true;
    }

    const sampleUserIds = sampleUsers.map(u => u.id);
    console.log('Found sample user IDs:', sampleUserIds);

    // Delete all recommendations sent by or to sample users
    const { error: recError } = await supabase
      .from('recommendations')
      .delete()
      .or(`sender_id.in.(${sampleUserIds.join(',')}),receiver_id.in.(${sampleUserIds.join(',')})`);

    if (recError) {
      console.error('Error deleting sample recommendations:', recError);
    } else {
      console.log('Sample recommendations deleted');
    }

    // Delete all friendships involving sample users
    const { error: friendshipError } = await supabase
      .from('friendships')
      .delete()
      .or(`user_id.in.(${sampleUserIds.join(',')}),friend_id.in.(${sampleUserIds.join(',')})`);

    if (friendshipError) {
      console.error('Error deleting sample friendships:', friendshipError);
    } else {
      console.log('Sample friendships deleted');
    }

    // Delete sample users
    const { error: deleteUserError } = await supabase
      .from('users')
      .delete()
      .in('spotify_id', ['user1', 'user2', 'user3', 'user4']);

    if (deleteUserError) {
      console.error('Error deleting sample users:', deleteUserError);
    } else {
      console.log('Sample users deleted');
    }

    console.log('All sample data removed successfully');
    return true;
  } catch (error) {
    console.error('Error in removeAllSampleData:', error);
    return false;
  }
};