import { Pressable, View } from "react-native";
import { ChevronRight } from "./icons";
import { C, Row, T } from "./ui";

export function ProfileSectionRow({
  label,
  detail,
  onPress,
}: {
  label: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={detail}
      onPress={onPress}
      style={{
        minHeight: 66,
        justifyContent: "center",
        borderBottomWidth: 1,
        borderBottomColor: C.line,
        paddingVertical: 10,
      }}
    >
      <Row>
        <View style={{ flex: 1, gap: 3 }}>
          <T>{label}</T>
          <T kind="small" style={{ color: C.muted }}>
            {detail}
          </T>
        </View>
        <ChevronRight size={18} color={C.muted} />
      </Row>
    </Pressable>
  );
}
