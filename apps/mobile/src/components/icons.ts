// Repris de Murphy (ae6a511:apps/mobile/src/components/icons.ts), adapté à Splashy.
/**
 * The Lucide icons of the app, imported each by its own path: the package's index would bring
 * every icon into the bundle (Metro does not tree-shake it, +2.3 MB of JS). Everything else
 * imports them from here, never from `lucide-react-native`. The types stay on the package:
 * `import type { LucideIcon } from 'lucide-react-native'` erases.
 */
import Bookmark from 'lucide-react-native/icons/bookmark';
import Newspaper from 'lucide-react-native/icons/newspaper';
import Settings from 'lucide-react-native/icons/settings';

export { Bookmark, Newspaper, Settings };
