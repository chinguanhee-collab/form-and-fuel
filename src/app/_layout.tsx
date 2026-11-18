import { Tabs } from "expo-router/js-tabs";
import { Easing, Platform } from "react-native";
import Shell, { AppRoot } from "../AppShell";
import { useReducedMotion } from "../motion";
import { C } from "../ui";
function Navigation() {
  const reduced = useReducedMotion();
  return (
    <Shell>
      <Tabs
        backBehavior="initialRoute"
        tabBar={() => null}
        screenOptions={{
          headerShown: false,
          // Browser-owned scene motion avoids the JS-driven 50px tab shift.
          animation: Platform.OS === "web" || reduced ? "none" : "shift",
          transitionSpec: {
            animation: "timing",
            config: {
              duration: Platform.OS === "web" || reduced ? 0 : 220,
              easing: Easing.out(Easing.cubic),
            },
          },
          sceneStyle: { backgroundColor: C.bg },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Today" }} />
        <Tabs.Screen name="training" options={{ title: "Training" }} />
        <Tabs.Screen name="muscle" options={{ title: "Muscle" }} />
        <Tabs.Screen name="nutrition" options={{ title: "Nutrition" }} />
        <Tabs.Screen name="progress" options={{ title: "Progress" }} />
      </Tabs>
    </Shell>
  );
}
export default function RootLayout() {
  return (
    <AppRoot>
      <Navigation />
    </AppRoot>
  );
}
