// Setup global de Jest para Expo SDK 58 + RN 0.88 + NativeWind 4 + Reanimated 4 + Expo Router
import { configure } from "@testing-library/react-native";

configure({ asyncUtilTimeout: 5000 });

// 1. Mock de expo-secure-store (módulo nativo iOS/Android)
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

// 2. Mock de @react-native-community/netinfo
jest.mock("@react-native-community/netinfo", () => ({
  addEventListener: jest.fn(() => jest.fn()),
  fetch: jest.fn(() =>
    Promise.resolve({ isConnected: true, isInternetReachable: true })
  ),
}));

// 3. Mock de expo-print y expo-sharing
jest.mock("expo-print", () => ({
  printToFileAsync: jest.fn(() => Promise.resolve({ uri: "file:///mock-report.pdf" })),
}));

jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

// 4. Mock ligero de react-native-reanimated y react-native-worklets
jest.mock("react-native-reanimated", () => {
  const React = require("react");
  const { View, Text, ScrollView, Image } = require("react-native");
  return {
    __esModule: true,
    default: {
      View,
      Text,
      ScrollView,
      Image,
      createAnimatedComponent: (Comp: any) => Comp,
    },
    useSharedValue: (v: any) => ({ value: v }),
    useAnimatedStyle: (fn: () => any) => fn(),
    withTiming: (v: any) => v,
    withSpring: (v: any) => v,
    Easing: { linear: (v: any) => v },
  };
});

// 5. Mock de expo-router (navegación verificable en pruebas de componentes)
jest.mock("expo-router", () => {
  const React = require("react");
  const mockRouter = {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
  };
  return {
    router: mockRouter,
    useRouter: jest.fn(() => mockRouter),
    useSegments: jest.fn(() => ["(admin)"]),
    useLocalSearchParams: jest.fn(() => ({})),
    useFocusEffect: jest.fn((cb: () => void) => {
      React.useEffect(() => {
        cb();
      }, [cb]);
    }),
    Stack: Object.assign(({ children }: any) => children, {
      Screen: () => null,
    }),
    Link: ({ children }: any) => children,
  };
});

// 6. Mock ligero de lucide-react-native (iconos SVG como componentes livianos)
jest.mock("lucide-react-native", () => {
  const React = require("react");
  const { View } = require("react-native");
  return new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        if (prop === "__esModule") return true;
        return function MockIcon(props: any) {
          return React.createElement(View, {
            testID: `icon-${String(prop)}`,
            ...props,
          });
        };
      },
    }
  );
});

// 7. Mock de AsyncStorage
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
  clear: jest.fn(() => Promise.resolve()),
}));
