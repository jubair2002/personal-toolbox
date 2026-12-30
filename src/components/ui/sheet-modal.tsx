import Ionicons from '@expo/vector-icons/Ionicons';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  BackHandler,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorBoundary } from '@/components/ui/error-boundary';
import { FontFamily } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

type PortalEntry = { id: string; node: ReactNode };

const portalMap = new Map<string, ReactNode>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function setPortalEntry(id: string, node: ReactNode | null) {
  if (node === null) {
    if (!portalMap.has(id)) return;
    portalMap.delete(id);
  } else {
    portalMap.set(id, node);
  }
  notify();
}

export function SheetPortalProvider({ children }: { children: ReactNode }) {
  return (
    <View style={styles.providerRoot}>
      {children}
      <SheetOverlayHost />
    </View>
  );
}

function SheetOverlayHost() {
  const [entries, setEntries] = useState<PortalEntry[]>([]);

  useEffect(() => {
    const sync = () => {
      setEntries(Array.from(portalMap.entries()).map(([id, node]) => ({ id, node })));
    };
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  if (entries.length === 0) return null;

  return (
    <View style={styles.portalLayer} pointerEvents="box-none">
      {entries.map((entry) => (
        <View key={entry.id} style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {entry.node}
        </View>
      ))}
    </View>
  );
}

type SheetModalProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

export function SheetModal({ visible, title, onClose, children }: SheetModalProps) {
  const id = useId();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [overlayHeight, setOverlayHeight] = useState(0);
  const [fullHeight, setFullHeight] = useState(0);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleClose = useCallback(() => {
    Keyboard.dismiss();
    setKeyboardHeight(0);
    onCloseRef.current();
  }, []);

  const handleOverlayLayout = useCallback((event: LayoutChangeEvent) => {
    const h = event.nativeEvent.layout.height;
    if (!Number.isFinite(h) || h <= 0) return;
    setOverlayHeight((prev) => (Math.abs(h - prev) > 2 ? h : prev));
    setFullHeight((prev) => (h > prev ? h : prev));
  }, []);

  useEffect(() => {
    if (!visible) return;

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(Math.max(0, e.endCoordinates?.height ?? 0));
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    const backSub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });

    return () => {
      showSub.remove();
      hideSub.remove();
      backSub.remove();
      setKeyboardHeight(0);
      setOverlayHeight(0);
      setFullHeight(0);
    };
  }, [visible, handleClose]);

  // Avoid double-offsetting when Android has already resized the window for the IME.
  const resizedAmount =
    fullHeight > 0 && overlayHeight > 0 ? Math.max(0, fullHeight - overlayHeight) : 0;
  const rawRemainingOffset =
    keyboardHeight > 0 ? Math.max(0, keyboardHeight - resizedAmount) : 0;
  const remainingOffset =
    overlayHeight > 0
      ? Math.min(rawRemainingOffset, Math.max(0, overlayHeight - 240))
      : rawRemainingOffset;

  useEffect(() => {
    if (!visible) {
      setPortalEntry(id, null);
      return;
    }

    if (Platform.OS === 'android') {
      // On Android (especially inside Expo Go where windowSoftInputMode is controlled
      // by the host app), lifting a bottom-anchored sheet with marginBottom fights
      // adjustPan/adjustResize and pushes the sheet straight off-screen.
      // Render a full-height sheet with paddingBottom inside the ScrollView instead.
      setPortalEntry(
        id,
        <View
          style={[
            styles.fullScreenOverlay,
            {
              backgroundColor: palette.surface,
              paddingTop: insets.top + 6,
            },
          ]}>
          <View
            style={[
              styles.header,
              styles.fullScreenHeader,
              { borderBottomColor: palette.border },
            ]}>
            <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
            <Pressable
              onPress={handleClose}
              hitSlop={10}
              accessibilityLabel="Close"
              style={[styles.closeBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Ionicons name="close" size={20} color={palette.textSecondary} />
            </Pressable>
          </View>
          <ErrorBoundary fallbackTitle="Form error">
            <ScrollView
              style={styles.fullScreenScroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.body,
                styles.fullScreenBody,
                {
                  paddingBottom:
                    keyboardHeight > 0
                      ? keyboardHeight + 24
                      : Math.max(insets.bottom, 24) + 16,
                },
              ]}>
              {children}
            </ScrollView>
          </ErrorBoundary>
        </View>
      );
      return;
    }

    const baseHeight = overlayHeight > 0 ? overlayHeight : undefined;
    const sheetMaxHeight = baseHeight
      ? Math.max(220, baseHeight - remainingOffset - insets.top - 24)
      : '88%';

    setPortalEntry(
      id,
      <View style={styles.overlay} onLayout={handleOverlayLayout}>
        <Pressable style={styles.backdrop} onPress={handleClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.surface,
              borderTopColor: palette.border,
              maxHeight: sheetMaxHeight,
              marginBottom: remainingOffset,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
            },
          ]}>
          <View style={[styles.handle, { backgroundColor: palette.border }]} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
            <Pressable
              onPress={handleClose}
              hitSlop={10}
              accessibilityLabel="Close"
              style={[styles.closeBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Ionicons name="close" size={20} color={palette.textSecondary} />
            </Pressable>
          </View>
          <ErrorBoundary fallbackTitle="Form error">
            <ScrollView
              style={styles.scroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}>
              {children}
            </ScrollView>
          </ErrorBoundary>
        </View>
      </View>
    );
  }, [
    visible,
    id,
    title,
    palette,
    overlayHeight,
    keyboardHeight,
    remainingOffset,
    insets.top,
    insets.bottom,
    handleClose,
    handleOverlayLayout,
    children,
  ]);

  useEffect(() => {
    return () => {
      setPortalEntry(id, null);
    };
  }, [id]);

  return null;
}

const styles = StyleSheet.create({
  providerRoot: {
    flex: 1,
  },
  portalLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
  },
  fullScreenOverlay: {
    flex: 1,
  },
  fullScreenHeader: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginBottom: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fullScreenScroll: {
    flex: 1,
  },
  fullScreenBody: {
    paddingHorizontal: 20,
    paddingTop: 16,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(6, 10, 18, 0.52)',
  },
  sheet: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    paddingHorizontal: 20,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  body: {
    gap: 14,
    paddingBottom: 16,
  },
});
