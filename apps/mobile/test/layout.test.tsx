// Repris de Murphy (ae6a511:apps/mobile/test/layout.test.tsx), adapté à Splashy.
import { useFonts } from 'expo-font';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { fontMap } from '../src/fonts';
import { useSettingsStore } from '../src/settings/store';
import { colors } from '../src/theme';
import { resetSecureStore, seedSettings } from './secureStore';

jest.mock(
  'expo-secure-store/build/ExpoSecureStore',
  () => jest.requireActual<typeof import('./secureStore')>('./secureStore').nativeSecureStoreMock,
);
jest.mock('expo-font', () => ({
  ...jest.requireActual<object>('expo-font'),
  useFonts: jest.fn(),
}));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-status-bar', () => ({
  ...jest.requireActual<object>('expo-status-bar'),
  StatusBar: jest.fn(() => null),
}));

const mockedUseFonts = jest.mocked(useFonts);
const FEED_TEXT = 'Bientôt tes premiers posts';

interface HostNode {
  type: string;
  props: Record<string, unknown>;
  children?: (HostNode | string)[] | null;
}

/** Props du premier élément natif de ce type dans l'arbre rendu. */
function findHostProps(tree: unknown, type: string): Record<string, unknown> {
  const pending = [tree];
  while (pending.length > 0) {
    const node = pending.shift();
    if (Array.isArray(node)) {
      pending.push(...(node as unknown[]));
    } else if (node !== null && typeof node === 'object') {
      const host = node as HostNode;
      if (host.type === type) return host.props;
      pending.push(...(host.children ?? []));
    }
  }
  throw new Error(`Aucun élément ${type} dans l’arbre rendu`);
}

/** Vrai si rien n'est rendu : pas d'arbre, ou une racine sans enfant. */
function isEmptyTree(tree: unknown): boolean {
  if (tree === null) return true;
  if (Array.isArray(tree)) return tree.every(isEmptyTree);
  const { children } = tree as HostNode;
  return children === undefined || children === null || children.length === 0;
}

describe('layout racine', () => {
  beforeEach(() => {
    mockedUseFonts.mockReset();
    jest.mocked(SplashScreen.hideAsync).mockClear();
    // Des réglages enregistrés par défaut : l'appli s'ouvre sur le Fil.
    resetSecureStore();
    seedSettings();
    useSettingsStore.setState({ settings: undefined });
  });

  it('ouvre l’écran de connexion quand aucun réglage n’est enregistré', async () => {
    mockedUseFonts.mockReturnValue([true, null]);
    resetSecureStore();

    await renderRouter('./src/app');

    expect(screen).toHavePathname('/connect');
    expect(screen.getByText('Se connecter')).toBeOnTheScreen();
    expect(screen.queryByText(FEED_TEXT)).toBeNull();
  });

  it('ouvre le Fil quand des réglages sont enregistrés', async () => {
    mockedUseFonts.mockReturnValue([true, null]);

    await renderRouter('./src/app');

    expect(screen).toHavePathname('/');
    expect(screen.getByText(FEED_TEXT)).toBeOnTheScreen();
    expect(useSettingsStore.getState().settings).not.toBeNull();
  });

  it('garde l’écran de démarrage dès le chargement du module, avant le premier rendu', async () => {
    mockedUseFonts.mockReturnValue([true, null]);

    await renderRouter('./src/app');

    const preventOrder = jest.mocked(SplashScreen.preventAutoHideAsync).mock.invocationCallOrder[0];
    const useFontsOrder = mockedUseFonts.mock.invocationCallOrder[0];
    expect(preventOrder).toBeDefined();
    expect(useFontsOrder).toBeDefined();
    expect(preventOrder ?? Infinity).toBeLessThan(useFontsOrder ?? -Infinity);
  });

  it('charge Plus Jakarta Sans de 400 à 800 sous les noms du thème', async () => {
    mockedUseFonts.mockReturnValue([true, null]);

    await renderRouter('./src/app');

    expect(mockedUseFonts.mock.calls[0]?.[0]).toBe(fontMap);
  });

  it('ne rend rien et garde l’écran de démarrage tant que la police n’est pas chargée', async () => {
    mockedUseFonts.mockReturnValue([false, null]);

    await renderRouter('./src/app');

    expect(isEmptyTree(screen.toJSON())).toBe(true);
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  });

  it('rend ses enfants et cache l’écran de démarrage une fois la police chargée', async () => {
    let finishLoading = (): void => {
      throw new Error('useFonts n’a pas été appelé');
    };
    mockedUseFonts.mockImplementation(() => {
      const [loaded, setLoaded] = useState(false);
      finishLoading = () => {
        setLoaded(true);
      };
      return [loaded, null];
    });
    await renderRouter('./src/app');
    expect(screen.queryByText(FEED_TEXT)).toBeNull();
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();

    await act(() => {
      finishLoading();
    });

    expect(screen.getByText(FEED_TEXT)).toBeOnTheScreen();
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
  });

  it('rend quand même l’appli, avec la police du système, si la police ne se charge pas', async () => {
    mockedUseFonts.mockReturnValue([false, new Error('police introuvable')]);

    await renderRouter('./src/app');

    expect(screen.getByText(FEED_TEXT)).toBeOnTheScreen();
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
  });

  it('peint la pile d’écrans aux couleurs du thème sombre', async () => {
    mockedUseFonts.mockReturnValue([true, null]);

    await renderRouter('./src/app');

    const tree = screen.toJSON();
    expect(findHostProps(tree, 'RNSScreenStack')).toMatchObject({
      nativeContainerBackgroundColor: colors.background,
    });
    expect(
      StyleSheet.flatten(
        findHostProps(tree, 'RNSScreenContentWrapper')['style'] as StyleProp<ViewStyle>,
      ),
    ).toMatchObject({ backgroundColor: colors.background });
  });

  it('met les icônes de la barre d’état en clair', async () => {
    mockedUseFonts.mockReturnValue([true, null]);

    await renderRouter('./src/app');

    expect(jest.mocked(StatusBar).mock.calls[0]?.[0]).toMatchObject({ style: 'light' });
  });

  it('affiche l’appli même si l’écran de démarrage natif ne peut pas être caché', async () => {
    mockedUseFonts.mockReturnValue([true, null]);
    jest.mocked(SplashScreen.hideAsync).mockRejectedValueOnce(new Error('déjà caché'));

    await renderRouter('./src/app');

    expect(screen.getByText(FEED_TEXT)).toBeOnTheScreen();
  });

  it('ne plante pas au chargement si l’écran de démarrage natif ne peut pas être retenu', async () => {
    const onUnhandled = jest.fn();
    process.on('unhandledRejection', onUnhandled);
    jest.isolateModules(() => {
      const splash = jest.requireMock<typeof SplashScreen>('expo-splash-screen');
      jest.mocked(splash.preventAutoHideAsync).mockRejectedValueOnce(new Error('pas de natif'));
      jest.requireActual('../src/app/_layout');
    });
    // The real timer: the tests run on fake ones. Unhandled rejections are reported after it.
    const { setImmediate: realSetImmediate } =
      jest.requireActual<typeof import('node:timers')>('node:timers');
    await new Promise((resolve) => realSetImmediate(resolve));
    process.off('unhandledRejection', onUnhandled);

    expect(onUnhandled).not.toHaveBeenCalled();
  });
});
