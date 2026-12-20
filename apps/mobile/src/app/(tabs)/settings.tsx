import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { createApiClient } from '../../api/client';
import { failureMessage, failureOf } from '../../api/errors';
import { fetch } from '../../api/fetch';
import { useSettingsStore } from '../../settings/store';
import { colors, fontFamily, fontSize, MIN_TOUCH, radii, spacing } from '../../theme';

/** What the saved server answers to `/health`: reachable, or the failure's message. */
type Answer = { ok: true } | { ok: false; message: string };

export default function SettingsScreen() {
  const settings = useSettingsStore((state) => state.settings);
  // The answer is kept with the settings it was given for: after « Changer de serveur », an answer
  // for the previous settings counts as no answer, and one that arrives late is stored but unused.
  const [answered, setAnswered] = useState<{ for: typeof settings; answer: Answer } | null>(null);
  const answer = answered !== null && answered.for === settings ? answered.answer : null;

  useEffect(() => {
    if (!settings) return;
    let current = true;
    void createApiClient({ getSettings: () => settings, fetch })
      .health()
      .then(
        (): Answer => ({ ok: true }),
        // ApiError carries no request detail; anything else is reported as unreachable.
        (error: unknown): Answer => ({ ok: false, message: failureMessage(failureOf(error)) }),
      )
      .then((result) => {
        if (current) setAnswered({ for: settings, answer: result });
      });
    return () => {
      current = false;
    };
  }, [settings]);

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        Réglages
      </Text>

      <Text style={styles.label}>Serveur</Text>
      <Text style={styles.value}>{settings?.serverUrl}</Text>
      <View accessibilityLiveRegion="polite">
        {answer === null && <Text style={styles.pending}>Vérification…</Text>}
        {answer?.ok === true && <Text style={styles.success}>Connecté</Text>}
        {answer?.ok === false && <Text style={styles.error}>{answer.message}</Text>}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Changer de serveur"
        style={styles.button}
        onPress={() => {
          router.push('/connect');
        }}
      >
        <Text style={styles.buttonText}>Changer de serveur</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: spacing[4], gap: spacing[2] },
  title: {
    color: colors.textStrong,
    fontFamily: fontFamily.extraBold,
    fontSize: fontSize.heading,
    marginTop: spacing[10],
    marginBottom: spacing[4],
  },
  label: {
    color: colors.textSecondary,
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.caption,
  },
  value: { color: colors.text, fontFamily: fontFamily.regular, fontSize: fontSize.body },
  pending: { color: colors.textSecondary, fontFamily: fontFamily.medium, fontSize: fontSize.body },
  success: { color: colors.success, fontFamily: fontFamily.medium, fontSize: fontSize.body },
  error: { color: colors.danger, fontFamily: fontFamily.medium, fontSize: fontSize.body },
  button: {
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    marginTop: spacing[4],
  },
  buttonText: {
    color: colors.textStrong,
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.body,
  },
});
