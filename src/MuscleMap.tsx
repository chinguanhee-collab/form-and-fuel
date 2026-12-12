import React from "react";
import { Platform, useWindowDimensions } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { muscles } from "./library";
import { muscleIllustration } from "./muscle-illustration";
import { C } from "./ui";
import { useReducedMotion } from "./motion";
import { motionEase, motionTiming } from "./motion-tokens";
import { hapticSelection } from "./haptics";
import { useStoreSelector } from "./store";
export function MuscleMap({
  side,
  selected,
  heatSets,
  recoveryMap,
  onSelect,
}: {
  side: "front" | "back";
  selected: string;
  heatSets?: Record<string, number>;
  recoveryMap?: Record<string, number>;
  onSelect: (id: string) => void;
}) {
  const { height } = useWindowDimensions();
  const hapticsEnabled = useStoreSelector(
    (s) => s.state.preferences?.hapticsEnabled !== false,
  );
  const map = muscleIllustration[side];
  function regionFill(muscle: string, index: number) {
    if (selected === muscle) return C.accent;
    if (recoveryMap) {
      const pct = recoveryMap[muscle] ?? 100;
      if (pct >= 80) return "#63a97d";
      if (pct >= 50) return "#b89352";
      return "#d15a62";
    }
    if (heatSets) {
      const sets = heatSets[muscle] ?? 0;
      if (sets >= 10) return "#63a97d";
      if (sets >= 5) return "#b89352";
      if (sets >= 1) return "#5c7394";
      return "#383838";
    }
    return index % 4 < 2 ? "#525252" : "#444444";
  }
  return (
    <Svg
      viewBox="20 0 300 525"
      width="100%"
      height={Math.min(340, Math.max(200, height * 0.34))}
      {...(Platform.OS === "web"
        ? { "aria-label": `${side} muscle map`, role: "group" }
        : { accessibilityLabel: `${side} muscle map` })}
    >
      {Platform.OS === "web" &&
        React.createElement(
          "style",
          null,
          `
        .ff-muscle-region:focus { outline: none; }
        .ff-muscle-region:focus-visible { outline: none; stroke: #ffffff; stroke-width: 4; }
        .ff-muscle-region { -webkit-tap-highlight-color: transparent; }
      `,
        )}
      <G stroke="#181818" strokeWidth={1.2} strokeLinejoin="round">
        <Path d={map.base} fill="#383838" />
        <Path
          d={map.base}
          fill="#383838"
          transform="translate(340 0) scale(-1 1)"
        />
        {map.regions.map((r, i) => (
          <Region
            key={i}
            primary={
              map.regions.findIndex((region) => region.muscle === r.muscle) ===
              i
            }
            d={r.d}
            transform={r.mirror ? "translate(340 0) scale(-1 1)" : undefined}
            fill={regionFill(r.muscle, i)}
            stroke={selected === r.muscle ? "#ffc3c7" : "#242424"}
            strokeWidth={selected === r.muscle ? 2.4 : 1.6}
            label={(muscles as any)[r.muscle].name}
            selected={selected === r.muscle}
            activate={() => {
              void hapticSelection(hapticsEnabled);
              onSelect(r.muscle);
            }}
          />
        ))}
      </G>
      <Path d={map.head} fill="#383838" stroke="#5c5c5c" strokeWidth={1.2} />
      <Path
        d={map.detail}
        transform="translate(340 0) scale(-1 1)"
        fill="none"
        stroke="#636363"
        strokeWidth={0.9}
        pointerEvents="none"
      />
      <Path
        d={map.detail}
        fill="none"
        stroke="#636363"
        strokeWidth={0.9}
        pointerEvents="none"
      />
    </Svg>
  );
}

function Region({
  primary,
  label,
  selected,
  activate,
  ...props
}: {
  primary: boolean;
  label: string;
  selected: boolean;
  activate: () => void;
  d: string;
  transform?: string;
  fill: string;
  stroke: string;
  strokeWidth: number;
}) {
  const reduced = useReducedMotion();
  // RN Web maps role=button onto an HTML button. An actual SVG path must retain
  // its SVG tag, so render it directly on web and use native Path on devices.
  return Platform.OS === "web" ? (
    React.createElement("path", {
      ...props,
      className: "ff-muscle-region",
      role: primary ? "button" : undefined,
      tabIndex: primary ? 0 : undefined,
      "aria-hidden": primary ? undefined : true,
      "aria-label": label,
      "aria-pressed": selected,
      onClick: (event: React.MouseEvent<SVGPathElement>) => {
        activate();
        if (event.detail > 0) event.currentTarget.blur();
      },
      onKeyDown: (event: React.KeyboardEvent) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          activate();
        }
      },
      style: {
        outline: "none",
        WebkitTapHighlightColor: "transparent",
        cursor: "pointer",
        transition: reduced
          ? "none"
          : `fill ${motionTiming.hover}ms ${motionEase}, stroke ${motionTiming.hover}ms ${motionEase}`,
      },
    })
  ) : (
    <>
      <Path
        {...props}
        onPress={activate}
        accessible={primary}
        accessibilityLabel={`${label}${selected ? ", selected" : ""}`}
      />
      <Path
        d={props.d}
        transform={props.transform}
        fill="none"
        stroke="transparent"
        strokeWidth={18}
        strokeLinecap="round"
        strokeLinejoin="round"
        accessible={false}
        onPress={activate}
      />
    </>
  );
}
