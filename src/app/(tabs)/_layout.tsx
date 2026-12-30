import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontFamily } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';
import { usePreferences } from '@/lib/preferences';

type TabRouteName = 'index' | 'money' | 'tasks' | 'tools' | 'settings';

const TAB_META: Record<
  TabRouteName,
  {
    label: string;
    activeIcon: keyof typeof Ionicons.glyphMap;
    inactiveIcon: keyof typeof Ionicons.glyphMap;
  }
> = {
  index: { label: 'Home', activeIcon: 'home', inactiveIcon: 'home-outline' },
  money: { label: 'Money', activeIcon: 'stats-chart', inactiveIcon: 'stats-chart-outline' },
  tasks: { label: 'Tasks', activeIcon: 'checkbox', inactiveIcon: 'checkbox-outline' },
  tools: { label: 'Tools', activeIcon: 'grid', inactiveIcon: 'grid-outline' },
  settings: { label: 'Profile', activeIcon: 'person', inactiveIcon: 'person-outline' },
};

function FloatingTabBar({
  state,
  emitter,
  navigateToTab,
}: {
  state: {
    index: number;
    routes: { key: string; name: string }[];
  };
  emitter: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => {
      defaultPrevented: boolean;
    };
  };
  navigateToTab: (routeKey: string) => void;
}) {
  const palette = usePalette();
  const { resolvedScheme } = usePreferences();
  const insets = useSafeAreaInsets();
  const isDark = resolvedScheme === 'dark';

  const dockBg = isDark ? 'rgba(26, 26, 35, 0.90)' : 'rgba(255, 255, 255, 0.92)';
  const dockBorder = isDark ? 'rgba(244, 244, 248, 0.10)' : 'rgba(23, 22, 43, 0.08)';
  const bottomOffset =
    Platform.OS === 'android'
      ? Math.max(insets.bottom - 10, 6)
      : Math.max(insets.bottom - 6, 8);

  return (
    <View pointerEvents="box-none" style={[styles.dockHost, { bottom: bottomOffset }]}>
      <View
        style={[
          styles.dock,
          {
            backgroundColor: dockBg,
            borderColor: dockBorder,
          },
        ]}>
        {state.routes.map((route, idx) => {
          const meta = TAB_META[route.name as TabRouteName];
          if (!meta) return null;
          const focused = state.index === idx;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              android_ripple={{ color: 'transparent' }}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta.label}
              style={({ pressed }) => [
                styles.tabItem,
                { opacity: pressed ? 0.65 : 1 },
              ]}>
              <Ionicons
                name={focused ? meta.activeIcon : meta.inactiveIcon}
                size={22}
                color={focused ? palette.accent : palette.tabInactive}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    color: focused ? palette.accent : palette.tabInactive,
                    fontFamily: focused ? FontFamily.bold : FontFamily.medium,
                  },
                ]}>
                {meta.label}
              </Text>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: focused ? palette.accent : 'transparent' },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const palette = usePalette();

  return (
    <Tabs
      tabBar={(props) => (
        <FloatingTabBar
          state={props.state}
          emitter={props.emitter}
          navigateToTab={props.navigateToTab}
        />
      )}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: palette.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="money" options={{ title: 'Money' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
      <Tabs.Screen name="tools" options={{ title: 'Tools' }} />
      <Tabs.Screen name="settings" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dockHost: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  dock: {
    width: '100%',
    maxWidth: 420,
    height: 64,
    borderRadius: 32,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 10,
    overflow: 'hidden',
  },
  tabItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingTop: 4,
  },
  label: {
    fontSize: 10.5,
    lineHeight: 13,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 1,
  },
});
