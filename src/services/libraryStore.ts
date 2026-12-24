import AsyncStorage from '@react-native-async-storage/async-storage';
import { SavedShape, parseSavedShape } from '@/domain/savedDiagram';
import { LibraryEntry, parseLibraryEntry } from '@/domain/libraryEntry';

const SAVED_SHAPES_KEY = 'savedShapes';

async function loadList<T>(key: string, parse: (raw: unknown) => T | null): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(parse).filter((x): x is T => x !== null);
  } catch {
    return [];
  }
}

export function loadSavedShapes(): Promise<SavedShape[]> {
  return loadList(SAVED_SHAPES_KEY, parseSavedShape);
}

export async function saveSavedShapes(shapes: SavedShape[]): Promise<void> {
  await AsyncStorage.setItem(SAVED_SHAPES_KEY, JSON.stringify(shapes));
}

const LIBRARY_ENTRIES_KEY = 'libraryEntries';

export function loadLibraryEntries(): Promise<LibraryEntry[]> {
  return loadList(LIBRARY_ENTRIES_KEY, parseLibraryEntry);
}

export async function saveLibraryEntries(entries: LibraryEntry[]): Promise<void> {
  await AsyncStorage.setItem(LIBRARY_ENTRIES_KEY, JSON.stringify(entries));
}
