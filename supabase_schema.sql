-- HearMeOut Database Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create users table
CREATE TABLE IF NOT EXISTS public.users (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    spotify_id TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    profile_image_url TEXT,
    email TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create friendships table
CREATE TABLE IF NOT EXISTS public.friendships (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    friend_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    status TEXT CHECK (status IN ('pending', 'accepted', 'blocked')) DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, friend_id)
);

-- Create recommendations table
CREATE TABLE IF NOT EXISTS public.recommendations (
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
CREATE TABLE IF NOT EXISTS public.rec_reactions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    recommendation_id UUID REFERENCES public.recommendations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    reaction_type TEXT CHECK (reaction_type IN ('loved', 'liked', 'saved', 'not_for_me')) NOT NULL,
    rating DECIMAL(2,1) CHECK (rating >= 0.5 AND rating <= 5.0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(recommendation_id, user_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_friendships_user_id ON public.friendships(user_id);
CREATE INDEX IF NOT EXISTS idx_friendships_friend_id ON public.friendships(friend_id);
CREATE INDEX IF NOT EXISTS idx_friendships_status ON public.friendships(status);
CREATE INDEX IF NOT EXISTS idx_recommendations_sender_id ON public.recommendations(sender_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_receiver_id ON public.recommendations(receiver_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_created_at ON public.recommendations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recommendations_listened ON public.recommendations(listened);
CREATE INDEX IF NOT EXISTS idx_rec_reactions_recommendation_id ON public.rec_reactions(recommendation_id);
CREATE INDEX IF NOT EXISTS idx_rec_reactions_user_id ON public.rec_reactions(user_id);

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

-- Enable Row Level Security
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rec_reactions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for users table
CREATE POLICY "Users can view all profiles" ON public.users
    FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" ON public.users
    FOR UPDATE USING (auth.uid()::text = spotify_id);

CREATE POLICY "Users can insert own profile" ON public.users
    FOR INSERT WITH CHECK (auth.uid()::text = spotify_id);

-- RLS Policies for friendships table
CREATE POLICY "Users can view their friendships" ON public.friendships
    FOR SELECT USING (
        user_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        ) OR 
        friend_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        )
    );

CREATE POLICY "Users can create friendships" ON public.friendships
    FOR INSERT WITH CHECK (
        user_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        )
    );

CREATE POLICY "Users can update friendship status" ON public.friendships
    FOR UPDATE USING (
        user_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        ) OR 
        friend_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        )
    );

-- RLS Policies for recommendations table
CREATE POLICY "Users can view their recommendations" ON public.recommendations
    FOR SELECT USING (
        sender_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        ) OR 
        receiver_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        )
    );

CREATE POLICY "Users can send recommendations to friends" ON public.recommendations
    FOR INSERT WITH CHECK (
        sender_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        ) AND
        EXISTS (
            SELECT 1 FROM public.friendships 
            WHERE (user_id = sender_id AND friend_id = receiver_id AND status = 'accepted')
               OR (user_id = receiver_id AND friend_id = sender_id AND status = 'accepted')
        )
    );

CREATE POLICY "Users can update their received recommendations" ON public.recommendations
    FOR UPDATE USING (
        receiver_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        )
    );

-- RLS Policies for rec_reactions table
CREATE POLICY "Users can view reactions to their recommendations" ON public.rec_reactions
    FOR SELECT USING (
        user_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        ) OR
        recommendation_id IN (
            SELECT id FROM public.recommendations 
            WHERE sender_id IN (
                SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
            )
        )
    );

CREATE POLICY "Users can react to recommendations they received" ON public.rec_reactions
    FOR INSERT WITH CHECK (
        user_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        ) AND
        recommendation_id IN (
            SELECT id FROM public.recommendations 
            WHERE receiver_id = user_id
        )
    );

CREATE POLICY "Users can update their own reactions" ON public.rec_reactions
    FOR UPDATE USING (
        user_id IN (
            SELECT id FROM public.users WHERE spotify_id = auth.uid()::text
        )
    );