export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          spotify_id: string
          display_name: string
          profile_image_url: string | null
          email: string
          created_at: string
        }
        Insert: {
          id?: string
          spotify_id: string
          display_name: string
          profile_image_url?: string | null
          email: string
          created_at?: string
        }
        Update: {
          id?: string
          spotify_id?: string
          display_name?: string
          profile_image_url?: string | null
          email?: string
          created_at?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          id: string
          user_id: string
          friend_id: string
          status: 'pending' | 'accepted' | 'blocked'
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          friend_id: string
          status?: 'pending' | 'accepted' | 'blocked'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          friend_id?: string
          status?: 'pending' | 'accepted' | 'blocked'
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      recommendations: {
        Row: {
          id: string
          sender_id: string
          receiver_id: string
          spotify_track_id: string | null
          spotify_album_id: string | null
          type: 'track' | 'album'
          track_name: string
          artist_name: string
          album_name: string
          album_art_url: string | null
          preview_url: string | null
          message: string | null
          listened: boolean
          listened_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          sender_id: string
          receiver_id: string
          spotify_track_id?: string | null
          spotify_album_id?: string | null
          type: 'track' | 'album'
          track_name: string
          artist_name: string
          album_name: string
          album_art_url?: string | null
          preview_url?: string | null
          message?: string | null
          listened?: boolean
          listened_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          sender_id?: string
          receiver_id?: string
          spotify_track_id?: string | null
          spotify_album_id?: string | null
          type?: 'track' | 'album'
          track_name?: string
          artist_name?: string
          album_name?: string
          album_art_url?: string | null
          preview_url?: string | null
          message?: string | null
          listened?: boolean
          listened_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      rec_reactions: {
        Row: {
          id: string
          recommendation_id: string
          user_id: string
          reaction_type: 'loved' | 'liked' | 'saved' | 'not_for_me'
          rating: number | null
          created_at: string
        }
        Insert: {
          id?: string
          recommendation_id: string
          user_id: string
          reaction_type: 'loved' | 'liked' | 'saved' | 'not_for_me'
          rating?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          recommendation_id?: string
          user_id?: string
          reaction_type?: 'loved' | 'liked' | 'saved' | 'not_for_me'
          rating?: number | null
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      friendship_status: 'pending' | 'accepted' | 'blocked'
      recommendation_type: 'track' | 'album'
      reaction_type: 'loved' | 'liked' | 'saved' | 'not_for_me'
    }
  }
}

// Convenience types
export type User = Database['public']['Tables']['users']['Row']
export type Friendship = Database['public']['Tables']['friendships']['Row']
export type Recommendation = Database['public']['Tables']['recommendations']['Row']
export type RecReaction = Database['public']['Tables']['rec_reactions']['Row']