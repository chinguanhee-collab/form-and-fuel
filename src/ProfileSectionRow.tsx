import React from "react";
import { Pressable, View } from "react-native";
import { ChevronRight } from "./icons";
import { C, Row, T } from "./ui";
import { font } from "./typography";

export function ProfileSectionRow({
  label,
  detail,
  icon,
  last = false,
  onPress,
}: {
  label: string;
  detail: string;
  icon?: React.ReactNode;
  last?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={detail}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 62,
        justifyContent: "center",
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: "#222222",
        paddingVertical: 10,
        opacity: pressed ? 0.78 : 1,
      })}
    >
      <Row style={{ gap: 12 }}>
        {icon && (
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              backgroundColor: C.raised,
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {icon}
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <T style={{ fontFamily: font.medium }}>{label}</T>
          <T kind="small" style={{ color: C.muted }}>
            {detail}
          </T>
        </View>
        <ChevronRight size={17} color={C.muted} />
      </Row>
    </Pressable>
  );
}
