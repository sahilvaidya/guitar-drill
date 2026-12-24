import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DiagramSnapshot, diagramKey, diagramTitle } from '@/domain/savedDiagram';
import { useSavedShapes } from '@/store/useSavedShapes';

interface Props {
  diagram: DiagramSnapshot;
  size?: number;
}

/** Star toggle that saves a reference diagram to Saved Shapes. */
export default function SaveShapeButton({ diagram, size = 20 }: Props) {
  const key = diagramKey(diagram);
  const isSaved = useSavedShapes(s => s.saved.some(x => x.key === key));
  const ensureLoaded = useSavedShapes(s => s.ensureLoaded);
  const toggle = useSavedShapes(s => s.toggle);

  useEffect(() => { ensureLoaded(); }, [ensureLoaded]);

  return (
    <Pressable
      onPress={() => toggle(diagram)}
      hitSlop={10}
      style={styles.button}
      accessibilityRole="button"
      accessibilityLabel={`${isSaved ? 'Remove' : 'Save'} ${diagramTitle(diagram)}`}
      accessibilityState={{ selected: isSaved }}
    >
      <Ionicons
        name={isSaved ? 'star' : 'star-outline'}
        size={size}
        color={isSaved ? '#FFCC00' : '#C7C7CC'}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { padding: 2 },
});
