import { useEffect, useRef } from "react";
import { Animated, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tap } from "./haptics";
import { Txt } from "./Text";
import { color, radius, space } from "./theme";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Optional line under the title. */
  sub?: string;
  children: React.ReactNode;
  /** Sticky footer (usually the confirm Button), kept above the home indicator. */
  footer?: React.ReactNode;
  /** Max height as a fraction of the screen. Defaults 0.9. Content scrolls past it. */
  maxHeight?: number;
}

/** Native style bottom sheet: dimmed backdrop, grab handle, drag down to close, sticky footer. */
export function Sheet({ open, onClose, title, sub, children, footer, maxHeight = 0.9 }: SheetProps) {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (open) { y.setValue(0); tap(); } }, [open, y]);
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 1.1) onClose();
        else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
      },
    }),
  ).current;
  const wide = width >= 768;
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.wrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close">
          <View style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim }]} />
        </Pressable>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ width: "100%", alignItems: "center" }}>
          <Animated.View style={[s.sheet, { maxHeight: height * maxHeight, paddingBottom: Math.max(insets.bottom, space.lg), transform: [{ translateY: y }] }, wide && { width: 520, borderRadius: radius.xl, marginBottom: space.xl }]}>
            <View {...pan.panHandlers} style={s.grab}>
              <View style={s.handle} />
              {!!title && <Txt v="h2" style={{ marginTop: space.md }}>{title}</Txt>}
              {!!sub && <Txt v="sub" style={{ marginTop: 4 }}>{sub}</Txt>}
            </View>
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: footer ? space.md : 0, gap: space.md }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
            {footer && <View style={{ paddingHorizontal: space.xl, paddingTop: space.sm }}>{footer}</View>}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "flex-end", alignItems: "center" },
  sheet: { width: "100%", backgroundColor: color.surface2, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: StyleSheet.hairlineWidth, borderColor: color.glassEdge },
  grab: { paddingHorizontal: space.xl, paddingTop: 10, paddingBottom: space.md },
  handle: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: color.line2 },
});
