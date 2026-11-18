import React, { memo } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { useIsFocused } from "expo-router";
import { useAppNavigation } from "./AppShell";
import { Tab } from "./model";
import { Today, Training, Muscle, Nutrition, Progress } from "./screens";
import { C } from "./ui";
import { MotionSurface } from "./MotionSurface";
import { motionTiming } from "./motion-tokens";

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
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const Screen = scenes[tab];
  return (
    <MotionSurface
      testID={`screen-scene-${tab}`}
      motionKey={tab}
      active={focused}
      duration={motionTiming.page}
      distance={10}
      style={{ flex: 1, minHeight: 0 }}
    >
      <ScrollView
        testID={`scene-scroll-${tab}`}
        style={{ flex: 1, backgroundColor: C.bg }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          padding: width >= 1100 ? 36 : 20,
          paddingBottom: width >= 1100 ? 40 : 110,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 1120, gap: 28 }}>
          <Screen {...props} />
        </View>
      </ScrollView>
    </MotionSurface>
  );
}
