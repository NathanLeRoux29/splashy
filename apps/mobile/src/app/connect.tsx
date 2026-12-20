// Repris de Murphy (ae6a511:apps/mobile/src/app/settings.tsx), adapté à Splashy.
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { createApiClient } from '../api/client';
import { failureMessage, failureOf } from '../api/errors';
import { fetch } from '../api/fetch';
import { defaultServerUrl } from '../settings/defaultServerUrl';
import { useSettingsStore } from '../settings/store';
import { validateSettings } from '../settings/validation';
import { colors, fontFamily, fontSize, MIN_TOUCH, radii, spacing } from '../theme';

const SAVE_FAILED_MESSAGE = "Impossible d'enregistrer les réglages sur ce téléphone.";

/** First launch, or « Changer de serveur » : the address and the access code of the server. */
export default function ConnectScreen() {
  const saved = useSettingsStore((state) => state.settings);
  // The saved address when the server is being changed; else the one written into the app at
  // build time, or nothing.
  const [serverUrl, setServerUrl] = useState(() => saved?.serverUrl ?? defaultServerUrl());
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Leaving the screen during a call cancels what follows: nothing saved, no navigation.
  const mounted = useRef(true);
  // A function, so that the value is read again after each `await`.
  const isMounted = () => mounted.current;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function onConnect() {
    const draft = validateSettings({ serverUrl, accessToken: code });
    if (!draft.ok) {
      setError(draft.message);
      return;
    }
    setError(null);
    // A press is a discrete event: React renders the disabled button before the next press.
    setBusy(true);
    try {
      await createApiClient({ getSettings: () => draft.value, fetch }).health();
    } catch (failure) {
      if (!isMounted()) return;
      // ApiError carries no request detail; anything else is reported as unreachable.
      setError(failureMessage(failureOf(failure)));
      setBusy(false);
      return;
    }
    if (!isMounted()) return;
    try {
      await useSettingsStore.getState().save(draft.value);
    } catch {
      if (!isMounted()) return;
      // The storage error is dropped: it could describe the stored values.
      setError(SAVE_FAILED_MESSAGE);
      setBusy(false);
      return;
    }
    if (!isMounted()) return;
    // Leaving unmounts the screen: the typed code goes with it. The button stays disabled until then.
    router.replace('/');
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text accessibilityRole="header" style={styles.title}>
        Splashy
      </Text>

      <Text style={styles.label}>Adresse du serveur</Text>
      <TextInput
        accessibilityLabel="Adresse du serveur"
        style={styles.input}
        value={serverUrl}
        onChangeText={(value) => {
          setServerUrl(value);
          setError(null);
        }}
        placeholder="http://192.0.2.10:3001"
        placeholderTextColor={colors.textSecondary}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />

      <Text style={styles.label}>Code d&apos;accès</Text>
      <TextInput
        accessibilityLabel="Code d'accès"
        style={styles.input}
        value={code}
        onChangeText={(value) => {
          setCode(value);
          setError(null);
        }}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Se connecter"
        accessibilityState={{ busy, disabled: busy }}
        disabled={busy}
        style={styles.button}
        onPress={() => void onConnect()}
      >
        <Text style={styles.buttonText}>Se connecter</Text>
      </Pressable>
      {error !== null && (
        <Text testID="connect-error" accessibilityLiveRegion="polite" style={styles.errorText}>
          {error}
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: spacing[6], gap: spacing[3] },
  title: {
    color: colors.textStrong,
    fontFamily: fontFamily.extraBold,
    fontSize: fontSize.title,
    marginBottom: spacing[4],
  },
  label: {
    color: colors.textSecondary,
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.caption,
    marginTop: spacing[2],
  },
  input: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: spacing[3],
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.body,
  },
  button: {
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
    borderRadius: radii.control,
    marginTop: spacing[4],
    backgroundColor: colors.primaryButton,
  },
  buttonText: {
    color: colors.onPrimaryButton,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
  },
  errorText: { color: colors.danger, fontFamily: fontFamily.medium, fontSize: fontSize.body },
});
