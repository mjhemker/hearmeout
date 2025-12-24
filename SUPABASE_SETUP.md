# Supabase Database Setup for HearMeOut

## Step 1: Create Tables in Supabase

1. Go to your Supabase project dashboard: https://supabase.com/dashboard/projects
2. Navigate to the **SQL Editor** in the left sidebar
3. Create a new query and copy-paste the contents of `supabase_simple_schema.sql`
4. Run the query to create all tables and sample data

## Step 2: Verify Tables Created

After running the schema, you should see these tables in your **Table Editor**:
- `users`
- `friendships` 
- `recommendations`
- `rec_reactions`

## Step 3: Check Sample Data

The schema includes sample users and data:
- 4 test users (Alice, Bob, Carol, David)
- Some friendships between them
- 2 sample recommendations

## Step 4: Test the Connection

1. Start your app: `npm run start`
2. Login with Spotify
3. Check the console logs - you should see:
   - "Attempting to create/update user: ..." 
   - "Supabase response: ..."

If you see the error `Could not find the table 'public.users'`, it means the schema wasn't created properly.

## Troubleshooting

### Error: "Could not find the table 'public.users'"

**Solution 1: Check Table Creation**
1. Go to Supabase Dashboard → Table Editor
2. Verify that the `users` table exists
3. If not, re-run the schema SQL

**Solution 2: Check API URL and Key**
1. Verify the Supabase URL and key in `utils/supabase.ts` match your project
2. Go to Supabase Dashboard → Settings → API
3. Copy the correct URL and anon key

**Solution 3: Public Schema Access**
1. In Supabase Dashboard → SQL Editor, run:
```sql
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
```

### Error: "RLS policy violation" 

Since we're not using Row Level Security initially, this shouldn't happen. If it does:
1. Disable RLS temporarily:
```sql
ALTER TABLE public.users DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.rec_reactions DISABLE ROW LEVEL SECURITY;
```

## Testing the Features

Once the database is set up:

1. **Friend Search**: Try searching for "Alice", "Bob", etc.
2. **Send Friend Request**: Add the sample users as friends
3. **Send Recommendations**: Send tracks to your friends
4. **View Recommendations**: See the sample recommendations in the stack

## Database Schema Overview

```
users
├── id (UUID, Primary Key)
├── spotify_id (Text, Unique) 
├── display_name (Text)
├── profile_image_url (Text, Optional)
├── email (Text)
└── created_at (Timestamp)

friendships
├── id (UUID, Primary Key)
├── user_id (UUID, Foreign Key → users.id)
├── friend_id (UUID, Foreign Key → users.id)
├── status (pending/accepted/blocked)
├── created_at (Timestamp)
└── updated_at (Timestamp)

recommendations
├── id (UUID, Primary Key)
├── sender_id (UUID, Foreign Key → users.id)
├── receiver_id (UUID, Foreign Key → users.id)
├── spotify_track_id (Text, Optional)
├── spotify_album_id (Text, Optional) 
├── type (track/album)
├── track_name (Text)
├── artist_name (Text)
├── album_name (Text)
├── album_art_url (Text, Optional)
├── preview_url (Text, Optional)
├── message (Text, Optional)
├── listened (Boolean)
├── listened_at (Timestamp, Optional)
└── created_at (Timestamp)

rec_reactions
├── id (UUID, Primary Key)
├── recommendation_id (UUID, Foreign Key → recommendations.id)
├── user_id (UUID, Foreign Key → users.id)
├── reaction_type (loved/liked/saved/not_for_me)
├── rating (Decimal, Optional)
└── created_at (Timestamp)
```