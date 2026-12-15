import { Stack } from "expo-router";

export default function ReturnsLayout() {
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
          title: "Devoluciones",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="new"
        options={{
          title: "Registrar Devolución",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="[id]"
        options={{
          title: "Detalle de Devolución",
          headerShown: false,
        }}
      />
    </Stack>
  );
}
