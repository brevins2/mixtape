import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import type { SavedMix } from '../type/mix';
import { storage } from '../storage/storage';

const MIXES_KEY = 'mixtape.saved-mixes';

function parseMixes(raw: string | undefined): SavedMix[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedMix[]) : [];
  } catch {
    return [];
  }
}

type MixesContextValue = {
  mixes: SavedMix[];
  getMix: (id: string) => SavedMix | undefined;
  saveMix: (mix: SavedMix) => void;
  deleteMix: (id: string) => void;
};

const MixesContext = createContext<MixesContextValue | undefined>(undefined);

export function MixesProvider({ children }: { children: React.ReactNode }) {
  const [mixes, setMixes] = useState<SavedMix[]>(() =>
    parseMixes(storage.getString(MIXES_KEY)),
  );

  const getMix = useCallback(
    (id: string) => mixes.find(mix => mix.id === id),
    [mixes],
  );

  const saveMix = useCallback(
    (mix: SavedMix) => {
      setMixes(prev => {
        const exists = prev.some(item => item.id === mix.id);
        const next = exists
          ? prev.map(item => (item.id === mix.id ? mix : item))
          : [mix, ...prev];
        storage.set(MIXES_KEY, JSON.stringify(next));
        return next;
      });
    },
    [],
  );

  const deleteMix = useCallback((id: string) => {
    setMixes(prev => {
      const next = prev.filter(item => item.id !== id);
      storage.set(MIXES_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo<MixesContextValue>(
    () => ({ mixes, getMix, saveMix, deleteMix }),
    [mixes, getMix, saveMix, deleteMix],
  );

  return (
    <MixesContext.Provider value={value}>{children}</MixesContext.Provider>
  );
}

export function useMixes(): MixesContextValue {
  const context = useContext(MixesContext);
  if (!context) {
    throw new Error('useMixes must be used within a MixesProvider');
  }
  return context;
}
