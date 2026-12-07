import { Stack } from "expo-router";

export default function MovementsLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#121212" },
        headerTintColor: "#FFFFFF",
        headerTitleStyle: { fontWeight: "bold" },
        contentStyle: { backgroundColor: "#F9FAFB" },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: "Historial de Movimientos",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="[id]"
        options={{
          title: "Detalle del Movimiento",
          headerShown: false,
        }}
      />
    </Stack>
  );
}
