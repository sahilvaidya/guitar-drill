import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import { Stack } from 'expo-router';
import { useChordNaming } from '@/store/useChordNaming';
import { CHORD_NAMING_SET_LABEL, ChordNamingSet } from '@/domain/chordNaming';
import DiagramSnapshotView from '@/components/DiagramSnapshotView';
import SaveShapeButton from '@/components/SaveShapeButton';
import AnswerDrillLayout, { drillStyles } from '@/components/AnswerDrillLayout';

export default function ChordNamingScreen() {
  const { settings, prompt, feedback, session, lifetime, initialize, submit, nextPrompt, setSettings } =
    useChordNaming();

  useEffect(() => { initialize(); }, [initialize]);

  const header = <Stack.Screen options={{ title: 'Name That Chord', headerBackTitle: 'Home' }} />;
  if (!prompt) return header;

  const solved = feedback?.isCorrect;
  // Hide the name under the chart until it's answered
  const diagram = solved ? prompt.diagram : { ...prompt.diagram, name: '?', sublabel: undefined };

  return (
    <>
      {header}
      <AnswerDrillLayout<ChordNamingSet>
        segment={{
          options: (['open', 'all'] as ChordNamingSet[]).map(v => ({ value: v, label: CHORD_NAMING_SET_LABEL[v] })),
          value: settings.set,
          onChange: set => setSettings({ set }),
        }}
        session={session}
        lifetime={lifetime}
        feedback={feedback}
        choices={prompt.choices}
        onSelect={submit}
        onNext={nextPrompt}
        correctText={`${prompt.diagram.name}${prompt.diagram.sublabel ? ` (${prompt.diagram.sublabel})` : ''}`}
      >
        <View style={drillStyles.card}>
          <Text style={drillStyles.instruction}>What chord is this? Orange dots are the root.</Text>
          <View style={[drillStyles.center, { paddingVertical: 8 }]}>
            <View style={{ transform: [{ scale: 1.5 }], marginVertical: 30 }}>
              <DiagramSnapshotView diagram={diagram} />
            </View>
          </View>
          {solved && (
            <View style={drillStyles.center}>
              <SaveShapeButton diagram={prompt.diagram} />
            </View>
          )}
        </View>
      </AnswerDrillLayout>
    </>
  );
}
