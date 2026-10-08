import { create } from 'zustand';

interface TrailerState {
  isOpen: boolean;
  trailerUrl: string | null;
  openTrailer: (url: string | null) => void;
  closeTrailer: () => void;
}

export const useTrailerStore = create<TrailerState>((set) => ({
  isOpen: false,
  trailerUrl: null,
  openTrailer: (url) => set({ isOpen: true, trailerUrl: url }),
  closeTrailer: () => set({ isOpen: false, trailerUrl: null }),
}));
