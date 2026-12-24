import React, { useEffect } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { Stack } from 'expo-router';
import { useScalePatternDrill } from '@/store/useScalePatternDrill';
import { DEGREE_CHOICES, promptKeyName, promptShapeName } from '@/domain/scaleDegreeDrill';
import { KeyMode } from '@/domain/cagedShapes';
import { GUITAR_STRINGS } from '@/domain/guitarString';
import FretboardView from '@/components/FretboardView';
import AnswerDrillLayout, { drillStyles } from '@/components/AnswerDrillLayout';

const PATTERN_COLOR = '#C7C7CC';
const ROOT_COLOR = '#FF9500';
const TARGET_COLOR = '#5856D6';

export default function ScaleDegreesScreen() {
  const { width } = useWindowDimensions();
  const { settings, prompt, feedback, session, lifetime, initialize, submit, nextPrompt, setSettings } =
    useScalePatternDrill();

  useEffect(() => { initialize(); }, [initialize]);

  const header = <Stack.Screen options={{ title: 'Scale Degrees', headerBackTitle: 'Home' }} />;
  if (!prompt) return header;

  const solved = feedback?.isCorrect;
  const highlighted = prompt.positions.map(p => {
    const isTarget = p.stringIndex === prompt.target.stringIndex && p.fret === prompt.target.fret;
    return {
      pos: { string: GUITAR_STRINGS[p.stringIndex], fret: p.fret },
      color: isTarget ? (solved ? '#28A745' : TARGET_COLOR) : p.degree === '1' ? ROOT_COLOR : PATTERN_COLOR,
      label: solved || p.degree === '1' ? p.degree : isTarget ? '?' : undefined,
    };
  });

  return (
    <>
      {header}
      <AnswerDrillLayout<KeyMode>
        segment={{
          options: [{ value: 'major', label: 'Major keys' }, { value: 'minor', label: 'Minor keys' }],
          value: settings.mode,
          onChange: mode => setSettings({ mode }),
        }}
        session={session}
        lifetime={lifetime}
        feedback={feedback}
        choices={DEGREE_CHOICES[settings.mode]}
        onSelect={submit}
        onNext={nextPrompt}
        correctText={`Degree ${prompt.target.degree} of ${promptKeyName(prompt)}`}
      >
        <View style={drillStyles.card}>
          <Text style={drillStyles.instruction}>Which degree is the purple note?</Text>
          <Text style={drillStyles.prompt}>{promptKeyName(prompt).replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭')}</Text>
          <Text style={drillStyles.body}>{promptShapeName(prompt)} scale position · roots in orange</Text>
        </View>
        <FretboardView width={width - 32} height={220} compactDots highlightedPositions={highlighted} />
      </AnswerDrillLayout>
    </>
  );
}
