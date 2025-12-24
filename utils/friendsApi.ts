import { supabase } from './supabase';
import { User, Friendship, Recommendation } from './database.types';

// User management
export const createOrUpdateUser = async (userData: {
  spotifyId: string;
  displayName: string;
  profileImageUrl?: string;
  email: string;
  likedRecommendationsPlaylistId?: string;
}): Promise<User | null> => {
  try {
    console.log('Attempting to create/update user:', userData);
    
    const { data, error } = await supabase
      .from('users')
      .upsert(
        {
          spotify_id: userData.spotifyId,
          display_name: userData.displayName,
          profile_image_url: userData.profileImageUrl,
          email: userData.email,
          liked_recommendations_playlist_id: userData.likedRecommendationsPlaylistId,
        },
        { onConflict: 'spotify_id' }
      )
      .select()
      .single();

    console.log('Supabase response:', { data, error });

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error creating/updating user:', error);
    return null;
  }
};

export const getCurrentUser = async (spotifyId: string): Promise<User | null> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('spotify_id', spotifyId)
      .single();

    if (error) {
      console.error('Error getting current user:', error);
      return null;
    }
    return data;
  } catch (error) {
    console.error('Error getting current user:', error);
    return null;
  }
};

export const updateUserPlaylistId = async (spotifyId: string, playlistId: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('users')
      .update({ liked_recommendations_playlist_id: playlistId })
      .eq('spotify_id', spotifyId);

    if (error) {
      console.error('Error updating user playlist ID:', error);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Error updating user playlist ID:', error);
    return false;
  }
};

// Friend search and management
export const searchUsers = async (query: string): Promise<Partial<User>[]> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, display_name, profile_image_url, spotify_id')
      .ilike('display_name', `%${query}%`)
      .limit(20);

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error searching users:', error);
    return [];
  }
};

export const sendFriendRequest = async (userId: string, friendId: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('friendships')
      .insert({
        user_id: userId,
        friend_id: friendId,
        status: 'pending',
      });

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error sending friend request:', error);
    return false;
  }
};

export const acceptFriendRequest = async (friendshipId: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('friendships')
      .update({ 
        status: 'accepted',
        updated_at: new Date().toISOString()
      })
      .eq('id', friendshipId);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error accepting friend request:', error);
    return false;
  }
};

export const getFriends = async (userId: string): Promise<(User & { unreadCount: number })[]> => {
  try {
    console.log('Getting friends for user:', userId);

    // Get accepted friendships where current user is the user_id
    const { data: friendships1, error: error1 } = await supabase
      .from('friendships')
      .select(`
        friend_id,
        users!friendships_friend_id_fkey (
          id,
          display_name,
          profile_image_url,
          spotify_id
        )
      `)
      .eq('user_id', userId)
      .eq('status', 'accepted');

    // Get accepted friendships where current user is the friend_id
    const { data: friendships2, error: error2 } = await supabase
      .from('friendships')
      .select(`
        user_id,
        users!friendships_user_id_fkey (
          id,
          display_name,
          profile_image_url,
          spotify_id
        )
      `)
      .eq('friend_id', userId)
      .eq('status', 'accepted');

    if (error1) {
      console.error('Error getting friendships1:', error1);
      throw error1;
    }
    if (error2) {
      console.error('Error getting friendships2:', error2);
      throw error2;
    }

    console.log('Friendships1 (user as sender):', friendships1?.length || 0);
    console.log('Friendships2 (user as receiver):', friendships2?.length || 0);

    // Normalize friendships - convert both to same structure
    const normalizedFriendships1 = (friendships1 || []).map(f => ({
      friend_id: f.friend_id,
      users: f.users
    }));

    const normalizedFriendships2 = (friendships2 || []).map(f => ({
      friend_id: f.user_id,  // In this case, the user_id is the friend
      users: f.users
    }));

    // Combine both sets of friendships
    const allFriendships = [...normalizedFriendships1, ...normalizedFriendships2];
    console.log('Total friendships found:', allFriendships.length);

    // Remove duplicates based on friend_id
    const uniqueFriendships = allFriendships.filter((friendship, index, array) =>
      array.findIndex(f => f.friend_id === friendship.friend_id) === index
    );
    console.log('Unique friendships after deduplication:', uniqueFriendships.length);

    // Get unread recommendation counts for each friend
    const friendsWithUnread = await Promise.all(
      uniqueFriendships.map(async (friendship: any) => {
        // Count recommendations that haven't been explicitly removed (listened = false)
        const { count } = await supabase
          .from('recommendations')
          .select('*', { count: 'exact', head: true })
          .eq('sender_id', friendship.friend_id)
          .eq('receiver_id', userId)
          .eq('listened', false);

        console.log(`Friend ${friendship.users?.display_name} has ${count || 0} unread recommendations`);

        return {
          ...friendship.users,
          unreadCount: count || 0,
        };
      })
    );

    console.log('Final friends list:', friendsWithUnread.map(f => f.display_name));
    return friendsWithUnread;
  } catch (error) {
    console.error('Error getting friends:', error);
    return [];
  }
};

export const getPendingFriendRequests = async (userId: string): Promise<(Friendship & { sender: User })[]> => {
  try {
    const { data, error } = await supabase
      .from('friendships')
      .select(`
        *,
        users!friendships_user_id_fkey (
          id,
          display_name,
          profile_image_url,
          spotify_id
        )
      `)
      .eq('friend_id', userId)
      .eq('status', 'pending');

    if (error) throw error;
    
    return (data || []).map((item: any) => ({
      ...item,
      sender: item.users
    }));
  } catch (error) {
    console.error('Error getting pending friend requests:', error);
    return [];
  }
};

// Recommendation management
export const sendRecommendation = async (recommendation: {
  senderId: string;
  receiverId: string;
  spotifyTrackId?: string;
  spotifyAlbumId?: string;
  type: 'track' | 'album';
  trackName: string;
  artistName: string;
  albumName: string;
  albumArtUrl?: string;
  previewUrl?: string;
  message?: string;
}): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('recommendations')
      .insert({
        sender_id: recommendation.senderId,
        receiver_id: recommendation.receiverId,
        spotify_track_id: recommendation.spotifyTrackId,
        spotify_album_id: recommendation.spotifyAlbumId,
        type: recommendation.type,
        track_name: recommendation.trackName,
        artist_name: recommendation.artistName,
        album_name: recommendation.albumName,
        album_art_url: recommendation.albumArtUrl,
        preview_url: recommendation.previewUrl,
        message: recommendation.message,
        listened: false, // Explicitly set as unread
      });

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error sending recommendation:', error);
    return false;
  }
};

export const getRecommendations = async (
  userId: string,
  friendId?: string,
  type: 'received' | 'sent' = 'received'
): Promise<(Recommendation & { sender: User; receiver: User })[]> => {
  try {
    let query = supabase
      .from('recommendations')
      .select(`
        *,
        sender:users!recommendations_sender_id_fkey (
          id,
          display_name,
          profile_image_url,
          spotify_id
        ),
        receiver:users!recommendations_receiver_id_fkey (
          id,
          display_name,
          profile_image_url,
          spotify_id
        )
      `)
      .order('created_at', { ascending: false });

    if (type === 'received') {
      query = query.eq('receiver_id', userId);
      if (friendId) {
        query = query.eq('sender_id', friendId);
      }
    } else {
      query = query.eq('sender_id', userId);
      if (friendId) {
        query = query.eq('receiver_id', friendId);
      }
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data || []).map((item: any) => ({
      ...item,
      sender: item.sender,
      receiver: item.receiver
    }));
  } catch (error) {
    console.error('Error getting recommendations:', error);
    return [];
  }
};

export const markRecommendationAsListened = async (recommendationId: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('recommendations')
      .update({ 
        listened: true,
        listened_at: new Date().toISOString()
      })
      .eq('id', recommendationId);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error marking recommendation as listened:', error);
    return false;
  }
};

export const addReaction = async (
  recommendationId: string,
  userId: string,
  reactionType: 'loved' | 'liked' | 'saved' | 'not_for_me',
  rating?: number
): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('rec_reactions')
      .upsert(
        {
          recommendation_id: recommendationId,
          user_id: userId,
          reaction_type: reactionType,
          rating: rating,
        },
        { onConflict: 'recommendation_id,user_id' }
      );

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error adding reaction:', error);
    return false;
  }
};