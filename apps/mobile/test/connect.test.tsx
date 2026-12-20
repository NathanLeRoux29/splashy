// Repris de Murphy (ae6a511:apps/mobile/test/settings/settingsScreen.test.tsx), adapté à Splashy.
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import TabsLayout from '../src/app/(tabs)/_layout';
import Feed from '../src/app/(tabs)/index';
import Saved from '../src/app/(tabs)/saved';
import SettingsScreen from '../src/app/(tabs)/settings';
import Connect from '../src/app/connect';
import { fetch } from '../src/api/fetch';
import { useSettingsStore } from '../src/settings/store';
import { colors } from '../src/theme';
import { envelope, hang, json, serve, type Handler } from './fakeServer';
import { nativeSecureStoreMock, resetSecureStore, secureStoreData } from './secureStore';

jest.mock(
  'expo-secure-store/build/ExpoSecureStore',
  () => jest.requireActual<typeof import('./secureStore')>('./secureStore').nativeSecureStoreMock,
);
jest.mock('../src/api/fetch', () => ({ fetch: jest.fn() }));

const BASE = 'http://192.0.2.10:3001';
const TOKEN = 'code-de-test-factice-0123456789';
const OFFLINE = 'Impossible de joindre le serveur Splashy.';

const routes = {
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': Feed,
  '(tabs)/saved': Saved,
  '(tabs)/settings': SettingsScreen,
  connect: Connect,
};

/** Opens the connection screen; `handler` answers the server. Returns the requests received. */
async function openConnect(handler: Handler = () => json({ status: 'ok' })) {
  const requests = serve(jest.mocked(fetch), BASE, handler);
  await renderRouter(routes, { initialUrl: '/connect' });
  return requests;
}

async function fill(url: string, code: string): Promise<void> {
  await fireEvent.changeText(screen.getByLabelText('Adresse du serveur'), url);
  await fireEvent.changeText(screen.getByLabelText("Code d'accès"), code);
}

async function connect(): Promise<void> {
  await fireEvent.press(screen.getByRole('button', { name: 'Se connecter' }));
}

describe('écran de connexion', () => {
  beforeEach(() => {
    resetSecureStore();
    jest.mocked(fetch).mockReset();
    useSettingsStore.setState({ settings: null });
    delete process.env.EXPO_PUBLIC_DEFAULT_SERVER_URL;
  });

  it('affiche le titre et les deux champs', async () => {
    await openConnect();

    expect(screen.getByText('Splashy')).toBeOnTheScreen();
    expect(screen.getByLabelText('Adresse du serveur')).toBeOnTheScreen();
    expect(screen.getByLabelText("Code d'accès")).toHaveProp('secureTextEntry', true);
  });

  it('propose l’adresse de EXPO_PUBLIC_DEFAULT_SERVER_URL', async () => {
    process.env.EXPO_PUBLIC_DEFAULT_SERVER_URL = BASE;

    await openConnect();

    expect(screen.getByLabelText('Adresse du serveur')).toHaveProp('value', BASE);
  });

  it('ne propose aucune adresse sans EXPO_PUBLIC_DEFAULT_SERVER_URL', async () => {
    await openConnect();

    expect(screen.getByLabelText('Adresse du serveur')).toHaveProp('value', '');
  });

  it('refuse une adresse invalide sans appeler le serveur', async () => {
    const requests = await openConnect();

    await fill('pas une adresse', TOKEN);
    await connect();

    expect(screen.getByText("L'adresse doit commencer par http:// ou https://.")).toBeOnTheScreen();
    expect(requests).toHaveLength(0);
    expect(secureStoreData.size).toBe(0);
  });

  it('refuse un code invalide sans appeler le serveur', async () => {
    const requests = await openConnect();

    await fill(BASE, 'court');
    await connect();

    expect(screen.getByText("Le code d'accès doit faire au moins 6 caractères.")).toBeOnTheScreen();
    expect(requests).toHaveLength(0);
  });

  it('avec un bon code, appelle le serveur, enregistre les réglages et ouvre les onglets', async () => {
    const requests = await openConnect();

    await fill(`${BASE}/`, TOKEN);
    await connect();

    expect(requests.map((request) => request.path)).toEqual(['/health']);
    expect(requests[0]?.headers.get('authorization')).toBe(`Bearer ${TOKEN}`);
    expect(Object.fromEntries(secureStoreData)).toEqual({
      'splashy.serverUrl': BASE,
      'splashy.accessToken': TOKEN,
    });
    expect(useSettingsStore.getState().settings).toEqual({ serverUrl: BASE, accessToken: TOKEN });
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Bientôt tes premiers posts')).toBeOnTheScreen();
  });

  it('avec un mauvais code, affiche « Code d’accès incorrect. » en rouge et n’enregistre rien', async () => {
    await openConnect(() => envelope(401, 'unauthorized', "Code d'accès incorrect."));

    await fill(BASE, TOKEN);
    await connect();

    const message = screen.getByText("Code d'accès incorrect.");
    expect(message).toHaveStyle({ color: colors.danger });
    expect(secureStoreData.size).toBe(0);
    expect(useSettingsStore.getState().settings).toBeNull();
    expect(screen).toHavePathname('/connect');
  });

  it('avec un serveur injoignable, affiche le message hors ligne et n’enregistre rien', async () => {
    await openConnect(() => {
      throw new TypeError('Network request failed');
    });

    await fill(BASE, TOKEN);
    await connect();

    expect(screen.getByText(OFFLINE)).toBeOnTheScreen();
    expect(secureStoreData.size).toBe(0);
    expect(screen).toHavePathname('/connect');
  });

  it('n’affiche jamais le code d’accès dans un message', async () => {
    await openConnect(() => envelope(503, 'unavailable', `Code ${TOKEN} refusé.`));

    await fill(BASE, TOKEN);
    await connect();

    expect(screen.getByText('Code •••• refusé.')).toBeOnTheScreen();
    expect(screen.queryByText(new RegExp(TOKEN))).toBeNull();
  });

  it('désactive le bouton pendant l’appel', async () => {
    await openConnect(hang);

    await fill(BASE, TOKEN);
    await connect();

    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeDisabled();
  });

  it('réactive le bouton après un échec et efface l’ancien message à la nouvelle tentative', async () => {
    await openConnect(() => envelope(401, 'unauthorized', "Code d'accès incorrect."));
    await fill(BASE, TOKEN);
    await connect();
    expect(screen.getByText("Code d'accès incorrect.")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeEnabled();

    await fireEvent.changeText(screen.getByLabelText("Code d'accès"), `${TOKEN}x`);

    expect(screen.queryByText("Code d'accès incorrect.")).toBeNull();
  });

  it('signale un enregistrement impossible sur le téléphone, sans ouvrir les onglets', async () => {
    await openConnect();
    nativeSecureStoreMock.default.setValueWithKeyAsync.mockImplementationOnce(() =>
      Promise.reject(new Error('Keystore indisponible')),
    );

    await fill(BASE, TOKEN);
    await connect();

    expect(
      screen.getByText("Impossible d'enregistrer les réglages sur ce téléphone."),
    ).toBeOnTheScreen();
    expect(screen).toHavePathname('/connect');
  });

  it('n’enregistre rien et ne navigue pas si l’écran est quitté pendant l’appel', async () => {
    let answer: (response: Response) => void = () => undefined;
    await openConnect(
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    );
    const replace = jest.spyOn(router, 'replace');
    await fill(BASE, TOKEN);
    await connect();

    await screen.unmount();
    await act(async () => {
      answer(json({ status: 'ok' }));
      await Promise.resolve();
    });

    expect(secureStoreData.size).toBe(0);
    expect(useSettingsStore.getState().settings).toBeNull();
    expect(replace).not.toHaveBeenCalled();
    replace.mockRestore();
  });
});
