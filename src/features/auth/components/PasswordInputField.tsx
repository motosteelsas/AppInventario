import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { Eye, EyeOff, Lock } from "lucide-react-native";

interface PasswordInputFieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  visible: boolean;
  onToggleVisible: () => void;
  showLabel: string;
  hideLabel: string;
  toggleTestID?: string;
  showLeftIcon?: boolean;
  autoComplete?: "current-password" | "new-password" | "off";
  containerClassName?: string;
  labelClassName?: string;
  inputRowClassName?: string;
}

/** Password input row with optional lock icon and visibility toggle button. */
export function PasswordInputField({
  label,
  value,
  onChangeText,
  placeholder,
  visible,
  onToggleVisible,
  showLabel,
  hideLabel,
  toggleTestID,
  showLeftIcon = true,
  autoComplete = "new-password",
  containerClassName = "mb-4",
  labelClassName = "text-xs font-semibold text-brand-black uppercase tracking-wider mb-2",
  inputRowClassName = "flex-row items-center border border-brand-border rounded-xl px-3 py-2.5 bg-gray-50 focus:border-brand-black",
}: PasswordInputFieldProps) {
  return (
    <View className={containerClassName}>
      <Text className={labelClassName}>{label}</Text>
      <View className={inputRowClassName}>
        {showLeftIcon ? <Lock size={18} color="#6B7280" /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          secureTextEntry={!visible}
          autoComplete={autoComplete}
          className={`flex-1 text-brand-black text-sm ${showLeftIcon ? "ml-2" : ""}`}
        />
        <TouchableOpacity
          onPress={onToggleVisible}
          accessibilityRole="button"
          accessibilityLabel={visible ? hideLabel : showLabel}
          testID={toggleTestID}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          className="ml-2 p-1 cursor-pointer"
        >
          {visible ? (
            <EyeOff size={18} color="#6B7280" />
          ) : (
            <Eye size={18} color="#6B7280" />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}
