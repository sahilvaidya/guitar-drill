import AsyncStorage from '@react-native-async-storage/async-storage';
import { SavedShape, parseSavedShape } from '@/domain/savedDiagram';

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
