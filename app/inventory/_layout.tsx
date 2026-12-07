import { Stack } from "expo-router";

export default function InventoryLayout() {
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
          title: "Existencias e Inventario",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="movement-new"
        options={{
          title: "Registrar Movimiento",
          headerShown: false,
        }}
      />
    </Stack>
  );
}
