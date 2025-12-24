export type Track = {
    songTitle: string;
    songArtists: { name: string }[] | undefined;
    albumName?: string;
    imageUrl?: string;
    duration: number;
    externalUrl?: string;
    previewUrl?: string;
    id?: string;
    playedAt?: string;
  };

export type RatedSong = {
  track: Track;
  rating: number;
  review?: string;
  dateRated: string;
};

export type SpotifyAuthResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export type LastfmTrack = {
  name: string;
  artist: string;
  playcount: number;
  url: string;
  image: string;
};

export type LastfmChartResponse = {
  tracks: {
    track: any[];
  };
};

export type ChartSection = {
  title: string;
  tracks: Track[];
  lastUpdated: string;
  icon: string;
};

export type ChartData = {
  globalTop50: ChartSection;
  genreSections: { [genre: string]: ChartSection };
};