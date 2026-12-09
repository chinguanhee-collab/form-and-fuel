import React, { memo, useCallback, useRef } from "react";
import {
  AccessibilityInfo,
  Platform,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { useIsFocused } from "expo-router";
import { useAppNavigation } from "./AppShell";
import { Tab } from "./model";
import { Today, Training, Muscle, Nutrition, Progress } from "./screens";
import { C } from "./ui";
import { MotionSurface } from "./MotionSurface";
import { getTabDirection, motionTiming } from "./motion-tokens";

const scenes = {
  Today: memo(Today),
  Training: memo(Training),
  Muscle: memo(Muscle),
  Nutrition: memo(Nutrition),
  Progress: memo(Progress),
};
// Each tab owns its scroll view and mounted screen. Changing tabs no longer
// destroys muscle filters, calendar month, or scroll position.
export function ScreenScene({ tab }: { tab: Tab }) {
  const props = useAppNavigation();
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const content = useRef<React.ComponentRef<typeof View>>(null);
  const focusSection = useCallback(
    (target: React.ComponentRef<typeof View>) => {
      if (Platform.OS === "web") {
        const element = target as unknown as HTMLElement;
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: "start", behavior: "instant" });
      } else if (content.current) {
        target.measureLayout(
          content.current,
          (_x, y) => {
            scroller.current?.scrollTo({ y, animated: false });
            AccessibilityInfo.sendAccessibilityEvent(target, "focus");
          },
          () => {},
        );
      }
    },
    [],
  );
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const Screen = scenes[tab];
  return (
    <MotionSurface
      testID={`screen-scene-${tab}`}
      motionKey={tab}
      active={focused}
      duration={motionTiming.page}
      distance={12}
      direction={getTabDirection(tab)}
      style={{ flex: 1, minHeight: 0 }}
    >
      <ScrollView
        ref={scroller}
        testID={`scene-scroll-${tab}`}
        style={{ flex: 1, backgroundColor: C.bg }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "web" ? "none" : "on-drag"}
        contentContainerStyle={{
          padding: width >= 1100 ? 36 : 20,
          paddingBottom:
            width >= 1100
              ? 40
              : tab === "Today" || tab === "Nutrition"
                ? 176
                : 116,
          alignItems: "center",
        }}
      >
        <View
          ref={content}
          collapsable={false}
          style={{ width: "100%", maxWidth: 1120, gap: 28 }}
        >
          <Screen {...props} focusSection={focusSection} />
        </View>
      </ScrollView>
    </MotionSurface>
  );
}
