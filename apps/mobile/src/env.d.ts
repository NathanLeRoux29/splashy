// Repris de Murphy (ae6a511:apps/mobile/src/env.d.ts), adapté à Splashy.
/**
 * Variables of `apps/mobile/.env` (see `.env.example`). Expo writes every `EXPO_PUBLIC_…` value
 * as is into the app when it is built, where anyone can read it: none of them may hold a secret.
 */
declare namespace NodeJS {
  interface ProcessEnv {
    /** Server address offered on the connection screen while no complete settings are saved (`src/settings/defaultServerUrl.ts`). */
    EXPO_PUBLIC_DEFAULT_SERVER_URL?: string;
  }
}
