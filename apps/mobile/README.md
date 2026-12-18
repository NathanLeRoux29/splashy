# Appli Splashy

L'appli mobile (Android, puis iOS) de Splashy. C'est une appli [Expo](https://expo.dev) (SDK 58), organisée avec Expo Router : les écrans sont dans `src/app/`. Pour l'instant, c'est une coquille : le thème sombre, la police Plus Jakarta Sans, et trois onglets (Fil, Enregistrés, Réglages) encore vides.

## Commandes

À lancer depuis `apps/mobile`, ou depuis la racine avec `pnpm --filter @splashy/mobile <commande>` :

| Commande             | Rôle                                                                                                |
| -------------------- | --------------------------------------------------------------------------------------------------- |
| `pnpm start`         | Lance Metro, qui envoie le code à la version de développement installée sur le téléphone.           |
| `pnpm android`       | Compile la version de développement, l'installe sur un émulateur Android, puis lance Metro.         |
| `pnpm typecheck`     | Génère les types des routes (`.expo/types/router.d.ts`), puis vérifie les types.                    |
| `pnpm test`          | Lance les tests Jest.                                                                               |
| `pnpm test:coverage` | Lance les tests avec la couverture (seuils : 90 % lignes, fonctions, instructions ; 85 % branches). |

## Lancer en développement

Les essais se font avec une _version de développement_ de l'appli (`expo-dev-client`). Elle ne contient pas le code JavaScript de l'appli : elle le reçoit de **Metro**, l'outil d'Expo qui tourne sur le PC, par le Wi-Fi, et se recharge à chaque modification du code.

1. **Compiler la version de développement**, la première fois puis après chaque changement natif (`app.json`, greffon, dépendance native). Il faut le SDK Android (`ANDROID_HOME`) et un JDK complet, avec `javac` (celui d'Android Studio, dossier `jbr`, convient) :

   ```sh
   pnpm install    # à la racine du dépôt, si ce n'est déjà fait
   cd apps/mobile
   pnpm exec expo prebuild --platform android --no-install
   cd android
   JAVA_HOME=<dossier d'Android Studio>/jbr ./gradlew assembleDebug -PreactNativeArchitectures=arm64-v8a
   ```

   L'APK se trouve dans `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` : le copier sur le téléphone par câble (mode USB « Transfert de fichiers ») et l'installer.

2. **Lancer Metro**, depuis la racine du dépôt :

   ```sh
   pnpm --filter @splashy/mobile start
   ```

3. **Ouvrir Splashy sur le téléphone**, sur le même Wi-Fi que le PC : toucher le PC dans la liste des serveurs trouvés, ou « Scan QR Code », ou saisir `http://<IP du PC>:8081`. Arrêter Metro (Ctrl+C) dès la fin des essais : il écoute tout le réseau local, ne l'utiliser que sur un réseau de confiance.

Trois onglets s'affichent sur fond noir, en Plus Jakarta Sans.

## Construire l'APK

Compiler l'APK sur le PC, le copier sur le téléphone par câble USB et l'installer à la main. Mêmes outils que ci-dessus :

```sh
pnpm install    # à la racine du dépôt, si ce n'est déjà fait
cd apps/mobile
pnpm exec expo prebuild --platform android --no-install
cd android
JAVA_HOME=<dossier d'Android Studio>/jbr ./gradlew createBundleReleaseJsAndAssets --rerun assembleRelease -PreactNativeArchitectures=arm64-v8a
```

Le dossier `android/` est généré par `prebuild` et ignoré par Git. L'APK se trouve dans `android/app/build/outputs/apk/release/app-release.apk`. L'option `-PreactNativeArchitectures=arm64-v8a` limite la compilation aux processeurs des téléphones réels : avec `x86_64` (émulateurs), Android refuse l'installation. Le build est signé avec la clé de debug du modèle d'Expo : elle suffit pour son propre téléphone, mais un APK signé avec une autre clé ne se met pas à jour par-dessus (désinstaller puis réinstaller).

## Thème

L'appli est toujours sombre. Les couleurs, les rayons, l'échelle d'espacement de 4 en 4, les polices et la taille tactile minimale (`MIN_TOUCH`, 44 px) sont des jetons figés de `src/theme.ts`, ainsi que la couleur de chaque famille (`familyColors`) et le thème de React Navigation (`navigationTheme`). Aucun autre fichier n'écrit de couleur en dur : un test parcourt tout `src/` sauf `src/theme.ts` et échoue sur toute chaîne de couleur.

La police Plus Jakarta Sans (graisses 400 à 800, `src/fonts.ts`) est chargée par le layout racine, qui garde l'écran de démarrage tant qu'elle n'est pas prête. Chaque graisse a son propre nom de police (`fontFamily.bold`…) : ne pas ajouter de `fontWeight`, qu'Android appliquerait en plus. Les icônes sont des icônes Lucide importées une par une depuis `src/components/icons.ts`.

## Versions des dépendances

Les dépendances Expo et React Native s'installent avec `npx expo install <paquet>`, qui choisit la version attendue par le SDK. Elles ne changent qu'au passage à un nouveau SDK ; Dependabot les ignore. `pnpm peers check`, lancé par `pnpm check` et par le CI, détecte les écarts de dépendances pairs.

## HTTP en clair : décision

Android refuse le HTTP en clair dans les APK de production. L'appli l'autorise avec le greffon `expo-build-properties` (`android.usesCleartextTraffic: true` dans `app.json`), pour joindre le serveur de la maison. Le serveur se joint de préférence par [Tailscale](https://tailscale.com), dont la liaison est chiffrée.
