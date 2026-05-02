export interface MusicPost {
  id: string;
  username: string;
  avatar: string;
  caption: string;
  videoUrl: string;
  thumbnailUrl: string;
  likes: number;
  comments: number;
  shares: number;
  metadata: {
    bpm: number;
    key: string;
    genre: string;
    instruments: string[];
  };
}
