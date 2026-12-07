import { Stack } from "expo-router";

export default function ProductsLayout() {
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
          title: "Catálogo de Productos",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="new"
        options={{
          title: "Nuevo Producto",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="[id]/index"
        options={{
          title: "Detalle del Producto",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="[id]/edit"
        options={{
          title: "Editar Producto",
          headerShown: false,
        }}
      />
    </Stack>
  );
}
