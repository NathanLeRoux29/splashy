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

jest.mock(
  'expo-secure-store/build/ExpoSecureStore',
  () => jest.requireActual<typeof import('./secureStore')>('./secureStore').nativeSecureStoreMock,
);
jest.mock('../src/api/fetch', () => ({ fetch: jest.fn() }));

const BASE = 'http://192.0.2.10:3001';
const TOKEN = 'code-de-test-factice-0123456789';

const routes = {
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': Feed,
  '(tabs)/saved': Saved,
  '(tabs)/settings': SettingsScreen,
  connect: Connect,
};

async function openSettings(handler: Handler) {
  const requests = serve(jest.mocked(fetch), BASE, handler);
  await renderRouter(routes, { initialUrl: '/settings' });
  return requests;
}

describe('onglet Réglages', () => {
  beforeEach(() => {
    jest.mocked(fetch).mockReset();
    useSettingsStore.setState({ settings: { serverUrl: BASE, accessToken: TOKEN } });
  });

  it('affiche l’adresse du serveur enregistrée, jamais le code d’accès', async () => {
    await openSettings(() => json({ status: 'ok' }));

    expect(screen.getByText(BASE)).toBeOnTheScreen();
    expect(screen.queryByText(new RegExp(TOKEN))).toBeNull();
  });

  it('interroge /health avec le code enregistré et affiche « Connecté »', async () => {
    const requests = await openSettings(() => json({ status: 'ok' }));

    expect(await screen.findByText('Connecté')).toBeOnTheScreen();
    expect(requests.map((request) => request.path)).toEqual(['/health']);
    expect(requests[0]?.headers.get('authorization')).toBe(`Bearer ${TOKEN}`);
  });

  it('indique que la vérification est en cours tant que le serveur n’a pas répondu', async () => {
    await openSettings(hang);

    expect(screen.getByText('Vérification…')).toBeOnTheScreen();
    expect(screen.queryByText('Connecté')).toBeNull();
  });

  it('affiche le message de l’échec, en rouge, quand le serveur est injoignable', async () => {
    await openSettings(() => {
      throw new TypeError('Network request failed');
    });

    const message = await screen.findByText('Impossible de joindre le serveur Splashy.');
    expect(message).toHaveStyle({ color: colors.danger });
    expect(screen.queryByText('Connecté')).toBeNull();
  });

  it('affiche « Code d’accès incorrect. » quand le serveur refuse le code', async () => {
    await openSettings(() => envelope(401, 'unauthorized', "Code d'accès incorrect."));

    expect(await screen.findByText("Code d'accès incorrect.")).toBeOnTheScreen();
  });

  it('« Changer de serveur » ouvre l’écran de connexion, avec l’adresse enregistrée', async () => {
    await openSettings(() => json({ status: 'ok' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Changer de serveur' }));

    expect(screen).toHavePathname('/connect');
    expect(screen.getByLabelText('Adresse du serveur')).toHaveProp('value', BASE);
  });

  it('ignore la réponse tardive de l’ancien serveur après un changement de réglages', async () => {
    const answers: ((response: Response) => void)[] = [];
    await openSettings(
      () =>
        new Promise<Response>((resolve) => {
          answers.push(resolve);
        }),
    );

    await act(async () => {
      useSettingsStore.setState({
        settings: { serverUrl: BASE, accessToken: `${TOKEN}-nouveau` },
      });
      await Promise.resolve();
    });
    // The new settings are answered first, then the previous ones, late: the late answer must
    // neither show « Connecté » nor replace the answer of the current settings.
    await act(async () => {
      answers[1]?.(envelope(401, 'unauthorized', "Code d'accès incorrect."));
      await Promise.resolve();
    });
    await act(async () => {
      answers[0]?.(json({ status: 'ok' }));
      await Promise.resolve();
    });

    expect(screen.queryByText('Connecté')).toBeNull();
    expect(screen.getByText("Code d'accès incorrect.")).toBeOnTheScreen();
  });
});
