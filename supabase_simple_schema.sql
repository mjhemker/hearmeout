-- Simple HearMeOut Database Schema (without RLS for now)
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop existing tables if they exist (be careful in production!)
DROP TABLE IF EXISTS public.rec_reactions;
DROP TABLE IF EXISTS public.recommendations;
DROP TABLE IF EXISTS public.friendships;
DROP TABLE IF EXISTS public.users;

-- Create users table
CREATE TABLE public.users (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    spotify_id TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    profile_image_url TEXT,
    email TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create friendships table
CREATE TABLE public.friendships (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    friend_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    status TEXT CHECK (status IN ('pending', 'accepted', 'blocked')) DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, friend_id)
);

-- Create recommendations table
CREATE TABLE public.recommendations (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    sender_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    receiver_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    spotify_track_id TEXT,
    spotify_album_id TEXT,
    type TEXT CHECK (type IN ('track', 'album')) NOT NULL,
    track_name TEXT NOT NULL,
    artist_name TEXT NOT NULL,
    album_name TEXT NOT NULL,
    album_art_url TEXT,
    preview_url TEXT,
    message TEXT,
    listened BOOLEAN DEFAULT FALSE,
    listened_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create rec_reactions table
CREATE TABLE public.rec_reactions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    recommendation_id UUID REFERENCES public.recommendations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    reaction_type TEXT CHECK (reaction_type IN ('loved', 'liked', 'saved', 'not_for_me')) NOT NULL,
    rating DECIMAL(2,1) CHECK (rating >= 0.5 AND rating <= 5.0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(recommendation_id, user_id)
);

-- Create indexes for performance
CREATE INDEX idx_friendships_user_id ON public.friendships(user_id);
CREATE INDEX idx_friendships_friend_id ON public.friendships(friend_id);
CREATE INDEX idx_friendships_status ON public.friendships(status);
CREATE INDEX idx_recommendations_sender_id ON public.recommendations(sender_id);
CREATE INDEX idx_recommendations_receiver_id ON public.recommendations(receiver_id);
CREATE INDEX idx_recommendations_created_at ON public.recommendations(created_at DESC);
CREATE INDEX idx_recommendations_listened ON public.recommendations(listened);
CREATE INDEX idx_rec_reactions_recommendation_id ON public.rec_reactions(recommendation_id);
CREATE INDEX idx_rec_reactions_user_id ON public.rec_reactions(user_id);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for friendships updated_at
CREATE TRIGGER update_friendships_updated_at 
    BEFORE UPDATE ON public.friendships 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Insert some sample data for testing
INSERT INTO public.users (spotify_id, display_name, email, profile_image_url) VALUES
('user1', 'Alice Johnson', 'alice@example.com', 'https://i.pravatar.cc/150?img=1'),
('user2', 'Bob Smith', 'bob@example.com', 'https://i.pravatar.cc/150?img=2'),
('user3', 'Carol Davis', 'carol@example.com', 'https://i.pravatar.cc/150?img=3'),
('user4', 'David Wilson', 'david@example.com', 'https://i.pravatar.cc/150?img=4');

-- Create some friendships
INSERT INTO public.friendships (user_id, friend_id, status) 
SELECT u1.id, u2.id, 'accepted'
FROM public.users u1, public.users u2
WHERE u1.spotify_id = 'user1' AND u2.spotify_id = 'user2';

INSERT INTO public.friendships (user_id, friend_id, status) 
SELECT u1.id, u2.id, 'accepted'
FROM public.users u1, public.users u2
WHERE u1.spotify_id = 'user1' AND u2.spotify_id = 'user3';

INSERT INTO public.friendships (user_id, friend_id, status) 
SELECT u1.id, u2.id, 'pending'
FROM public.users u1, public.users u2
WHERE u1.spotify_id = 'user2' AND u2.spotify_id = 'user4';

-- Create some sample recommendations
INSERT INTO public.recommendations (sender_id, receiver_id, type, track_name, artist_name, album_name, album_art_url, message)
SELECT 
    u1.id, 
    u2.id, 
    'track',
    'Blinding Lights',
    'The Weeknd',
    'After Hours',
    'https://i.scdn.co/image/ab67616d0000b273296e10b7488a4c9b4e9c9b9e',
    'This song is amazing! You have to listen to it.'
FROM public.users u1, public.users u2
WHERE u1.spotify_id = 'user2' AND u2.spotify_id = 'user1';

INSERT INTO public.recommendations (sender_id, receiver_id, type, track_name, artist_name, album_name, album_art_url, message)
SELECT 
    u1.id, 
    u2.id, 
    'track',
    'Good 4 U',
    'Olivia Rodrigo',
    'SOUR',
    'https://i.scdn.co/image/ab67616d0000b273a91c10fe9472d9bd89802e5a',
    'Perfect for your playlist!'
FROM public.users u1, public.users u2
WHERE u1.spotify_id = 'user3' AND u2.spotify_id = 'user1';