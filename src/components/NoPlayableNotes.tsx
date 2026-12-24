import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';

/** Shown in place of a drill when the mode, fret range and strings leave no notes to ask. */
export default function NoPlayableNotes({
  onOpenSettings, onRetry,
}: {
  onOpenSettings: () => void;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>No notes to practice</Text>
      <Text style={styles.body}>
        Your current mode, fret range and strings don't include any notes. Widen the fret
        range, add strings, or switch to Chromatic in Settings.
      </Text>
      <Pressable style={styles.primary} onPress={onOpenSettings} accessibilityRole="button">
        <Text style={styles.primaryText}>Open Settings</Text>
      </Pressable>
      {onRetry && (
        <Pressable style={styles.secondary} onPress={onRetry} accessibilityRole="button">
          <Text style={styles.secondaryText}>Try Again</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { fontSize: 20, fontWeight: '700', color: '#1C1C1E', marginBottom: 8 },
  body: { fontSize: 15, color: '#8E8E93', textAlign: 'center', marginBottom: 24, lineHeight: 21 },
  primary: {
    backgroundColor: '#007AFF', borderRadius: 12, paddingVertical: 14,
    alignSelf: 'stretch', alignItems: 'center',
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  secondary: { paddingVertical: 14, alignSelf: 'stretch', alignItems: 'center' },
  secondaryText: { color: '#007AFF', fontSize: 17, fontWeight: '600' },
});
