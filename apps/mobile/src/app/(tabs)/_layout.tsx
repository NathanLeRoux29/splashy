import { Redirect, Tabs } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';

import { Icon } from '../../components/Icon';
import { Bookmark, Newspaper, Settings } from '../../components/icons';
import { useSettingsStore } from '../../settings/store';
import { colors, fontFamily, iconSize } from '../../theme';

/** The tab bar's icon: white when the tab is open, grey otherwise (the theme's tokens). */
function tabIcon(icon: LucideIcon) {
  return function TabIcon({ focused }: { focused: boolean }) {
    return (
      <Icon
        icon={icon}
        size={iconSize.tab}
        color={focused ? colors.textStrong : colors.textSecondary}
      />
    );
  };
}

export default function TabsLayout() {
  const settings = useSettingsStore((state) => state.settings);
  // No saved server (`null`): the app opens on the connection screen. `undefined` means the
  // settings are not read yet; the root layout renders nothing until then.
  if (settings === null) return <Redirect href="/connect" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textStrong,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontFamily: fontFamily.medium },
        // Translucent bar: the screens scroll under it.
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: colors.backdrop,
          borderTopColor: colors.border,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarButtonTestID: 'tab-feed',
          title: 'Fil',
          tabBarIcon: tabIcon(Newspaper),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          tabBarButtonTestID: 'tab-saved',
          title: 'Enregistrés',
          tabBarIcon: tabIcon(Bookmark),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarButtonTestID: 'tab-settings',
          title: 'Réglages',
          tabBarIcon: tabIcon(Settings),
        }}
      />
    </Tabs>
  );
}
