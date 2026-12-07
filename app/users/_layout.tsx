import { Stack } from "expo-router";

export default function UsersLayout() {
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
          title: "Personal Autorizado",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="new"
        options={{
          title: "Registrar Usuario",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="[id]"
        options={{
          title: "Perfil y Actividad",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="audit-logs"
        options={{
          title: "Registro de Auditoría",
          headerShown: false,
        }}
      />
    </Stack>
  );
}
