import React from "react";
import { Image, View } from "react-native";
import { Dumbbell } from "./icons";
import { exercisePictureFor } from "./exercise-pictures";
import { C } from "./ui";

export function ExerciseThumb({
  id,
  size = 48,
}: {
  id: string;
  size?: number;
}) {
  const picture = exercisePictureFor(id);
  const radius = size >= 54 ? 14 : 12;
  if (picture) {
    return (
      <Image
        accessible={false}
        source={picture}
        resizeMode="contain"
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: "#d7d7d2",
          borderWidth: 1,
          borderColor: "#2d2d2d",
          flexShrink: 0,
        }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: "#1f1f1f",
        borderWidth: 1,
        borderColor: "#2d2d2d",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <Dumbbell size={Math.round(size * 0.38)} color={C.muted} />
    </View>
  );
}
