import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { HeaderButton } from '@/components/ui/header-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useProfile, useUpdateProfile } from '@/lib/data';
import {
  COMPONENT_KINDS,
  formatScore,
  parseGradeTemplate,
  templateProblem,
  type GradeComponentKind,
  type TemplateComponent,
} from '@/lib/grades';
import { parseDecimal } from '@/lib/numbers';
import { radius, spacing, typography, useColors } from '@/theme';

type Row = { name: string; kind: GradeComponentKind; weight: string };

/** The grade parts every new course starts with. */
export default function GradeTemplateScreen() {
  const colors = useColors();
  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const [rows, setRows] = useState<Row[]>(
    parseGradeTemplate(profile?.grade_template ?? null).map((part) => ({ ...part, weight: formatScore(part.weight) })),
  );

  const parts = rows.map((row) => ({ name: row.name.trim(), kind: row.kind, weight: parseDecimal(row.weight) }));
  const valid = parts.every((part) => part.weight !== undefined);
  const problem = valid ? templateProblem(parts as TemplateComponent[]) : 'Weights must be numbers.';

  function update(index: number, values: Partial<Row>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...values } : row)));
  }

  function chooseKind(index: number) {
    Alert.alert('Type', undefined, [
      ...COMPONENT_KINDS.map((kind) => ({ text: kind.label, onPress: () => update(index, { kind: kind.value }) })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  function save() {
    updateProfile.mutate(
      { grade_template: parts as TemplateComponent[] },
      { onSuccess: () => router.back(), onError: (error) => Alert.alert('Could not save', error.message) },
    );
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: 'Grade Template',
          headerLeft: () => <HeaderButton title="Cancel" onPress={() => router.back()} />,
          headerRight: () => (
            <HeaderButton title="Save" bold disabled={!!problem} loading={updateProfile.isPending} onPress={save} />
          ),
        }}
      />
      <ListSection
        header="Part · type · weight %"
        footer={problem ?? 'New courses start with these parts. Existing courses keep their own.'}>
        {rows.map((row, index) => (
          <View key={index} style={styles.row}>
            <TextInput
              value={row.name}
              onChangeText={(name) => update(index, { name })}
              placeholder="Name"
              placeholderTextColor={colors.tertiaryLabel}
              accessibilityLabel={`Part ${index + 1} name`}
              style={[typography.body, styles.name, { color: colors.label }]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Type of ${row.name}`}
              onPress={() => chooseKind(index)}
              style={[styles.kind, { backgroundColor: colors.fill }]}>
              <Text variant="footnote" numberOfLines={1}>
                {COMPONENT_KINDS.find((kind) => kind.value === row.kind)?.label}
              </Text>
            </Pressable>
            <TextInput
              value={row.weight}
              onChangeText={(weight) => update(index, { weight })}
              keyboardType="decimal-pad"
              accessibilityLabel={`Weight of ${row.name}`}
              style={[typography.body, styles.weight, { color: colors.label, backgroundColor: colors.fill }]}
            />
            <HeaderButton title="−" onPress={() => setRows((current) => current.filter((_, i) => i !== index))} />
          </View>
        ))}
        <ListRow
          title="Add Part"
          onPress={() => setRows((current) => [...current, { name: '', kind: 'other', weight: '0' }])}
        />
      </ListSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  name: {
    flex: 1,
  },
  kind: {
    maxWidth: 110,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  weight: {
    width: 56,
    minHeight: 36,
    borderRadius: radius.sm,
    textAlign: 'center',
  },
});
