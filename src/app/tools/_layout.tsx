import { Stack } from 'expo-router';

import { usePalette } from '@/hooks/use-palette';

export default function ToolsLayout() {
  const palette = usePalette();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.background },
      }}>
      <Stack.Screen name="bills" />
      <Stack.Screen name="subscriptions" />
      <Stack.Screen name="links" />
      <Stack.Screen name="monitor/index" />
      <Stack.Screen name="monitor/[id]" />
      <Stack.Screen name="notes/index" />
      <Stack.Screen name="notes/[id]" />
      <Stack.Screen name="loans/index" />
      <Stack.Screen name="loans/[id]" />
      <Stack.Screen name="habits" />
      <Stack.Screen name="documents" />
      <Stack.Screen name="network" />
    </Stack>
  );
}
