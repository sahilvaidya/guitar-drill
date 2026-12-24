import AsyncStorage from '@react-native-async-storage/async-storage';
import { PracticeEntry, parsePracticeEntry } from '@/domain/practiceLog';

const PRACTICE_LOG_KEY = 'practiceLog';

export async function loadPracticeLog(): Promise<PracticeEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(PRACTICE_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(parsePracticeEntry).filter((e): e is PracticeEntry => e !== null);
  } catch {
    return [];
  }
}

export async function savePracticeLog(entries: PracticeEntry[]): Promise<void> {
  await AsyncStorage.setItem(PRACTICE_LOG_KEY, JSON.stringify(entries));
}
