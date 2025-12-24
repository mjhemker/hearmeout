# HearMeOut - Music Rating & Discovery App

A React Native app that allows users to rate, discover, and track their music journey using Spotify's API.

## Features

- 🎵 **Music Discovery**: Browse your top tracks and recently played songs
- ⭐ **Song Rating**: Rate songs out of 5 stars with half-star precision
- 📝 **Reviews**: Add optional text reviews to your ratings
- 🔍 **Search**: Search and discover new music to rate
- 📊 **Profile**: View your listening habits across different time periods
- 💾 **Local Storage**: All ratings are saved locally on your device

## Prerequisites

Before running this app, you'll need:

1. **Node.js** (v16 or higher)
2. **npm** or **yarn**
3. **Expo CLI**: `npm install -g @expo/cli`
4. **Spotify Developer Account** (for API access)

## Setup Instructions

### 1. Clone the Repository
```bash
git clone <repository-url>
cd HearMeOut
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Spotify API Setup

**IMPORTANT**: You need to set up your own Spotify app to use this project.

1. Go to [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Click "Create an App"
3. Fill in the app details:
   - **App Name**: HearMeOut (or any name you prefer)
   - **App Description**: Music rating and discovery app
   - **Redirect URI**: `exp://localhost:8084` (for Expo)
4. Save your app and note the **Client ID**

### 4. Configure API Keys

Open `utils/env.ts` and update the following:

```typescript
const CLIENT_ID = "YOUR_SPOTIFY_CLIENT_ID_HERE";
const REDIRECT_URI = "exp://localhost:8084"; // Keep this as is for Expo
```

Replace `"YOUR_SPOTIFY_CLIENT_ID_HERE"` with your actual Spotify Client ID.

### 5. Run the App

```bash
# Start the Expo development server
npm start

# Or run on specific platforms
npm run ios     # iOS simulator
npm run android # Android emulator
npm run web     # Web browser
```

## Important Notes

### For Other Developers

If you're downloading this code from GitHub, you **MUST**:

1. **Create your own Spotify app** in the Spotify Developer Dashboard
2. **Update the CLIENT_ID** in `utils/env.ts` with your own Client ID
3. **Configure the redirect URI** in your Spotify app settings to match `exp://localhost:8084`

The app **will not work** without these steps because:
- The current CLIENT_ID is tied to the original developer's Spotify app
- Spotify requires apps to be registered with specific redirect URIs
- API requests will fail without proper authentication setup

### Spotify App Configuration

Make sure your Spotify app has these settings:
- **Redirect URIs**: `exp://localhost:8084`
- **API Scopes**: The app requests these permissions:
  - `user-read-currently-playing`
  - `user-read-recently-played` 
  - `user-read-playback-state`
  - `user-top-read`
  - `user-modify-playback-state`
  - `streaming`
  - `user-read-email`
  - `user-read-private`

## Project Structure

```
HearMeOut/
├── components/          # Reusable UI components
│   ├── Dropdown.tsx    # Generic dropdown component
│   ├── SearchBar.tsx   # Search input component
│   ├── SongItem.tsx    # Song display component
│   └── StarRating.tsx  # Interactive star rating component
├── screens/            # App screens
│   ├── ProfileScreen.tsx    # User profile and top tracks
│   ├── RatingsScreen.tsx    # Song rating and review management
│   └── RecsScreen.tsx       # Music recommendations (placeholder)
├── utils/              # Utilities and configurations
│   ├── apiOptions.ts   # Spotify API functions
│   ├── env.ts          # Environment configuration
│   ├── storage.ts      # Local data storage utilities
│   ├── types.ts        # TypeScript type definitions
│   └── useSpotifyAuth.ts # Spotify authentication hook
└── App.tsx             # Main app component and navigation
```

## Technologies Used

- **React Native** with **TypeScript**
- **Expo** for development and building
- **Spotify Web API** for music data
- **AsyncStorage** for local data persistence
- **Material Icons** for UI icons
- **Lodash** for utility functions

## Assignment Requirements Met

✅ At least one third-party library (lodash, AsyncStorage, Material Icons)
✅ No TypeScript errors
✅ No untyped (.js/.jsx) files
✅ No @ts-ignore suppressions
✅ No explicit 'any' types

## Troubleshooting

### "Could not find module" errors
Make sure you've run `npm install` to install all dependencies.

### Spotify authentication fails
1. Verify your CLIENT_ID is correct in `utils/env.ts`
2. Ensure your Spotify app's redirect URI matches `exp://localhost:8084`
3. Make sure your Spotify app is not in development mode restrictions

### App crashes on startup
Check that all dependencies are properly installed and your Node.js version is compatible.

## License

This project is for educational purposes as part of a mobile development course.