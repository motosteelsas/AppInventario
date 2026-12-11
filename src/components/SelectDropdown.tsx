import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Check, ChevronDown, X } from "lucide-react-native";

export interface DropdownOption<T extends string> {
  label: string;
  value: T;
  description?: string;
}

interface SelectDropdownProps<T extends string> {
  label: string;
  placeholder?: string;
  value: T | null;
  options: Array<DropdownOption<T>>;
  onSelect: (value: T) => void;
  testID?: string;
  required?: boolean;
}

/**
 * Selector desplegable multiplataforma (Web, iOS, Android) usando Modal nativo de RN.
 */
export function SelectDropdown<T extends string>({
  label,
  placeholder = "Seleccionar...",
  value,
  options,
  onSelect,
  testID,
  required = false,
}: SelectDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((opt) => opt.value === value);

  return (
    <View>
      <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
        {label} {required ? "*" : ""}
      </Text>

      <TouchableOpacity
        testID={testID}
        onPress={() => setOpen(true)}
        className="flex-row items-center justify-between border border-brand-border rounded-xl px-3.5 py-3 bg-gray-50 active:bg-gray-100"
      >
        <Text
          className={`text-sm font-semibold ${
            selected ? "text-brand-black" : "text-gray-400"
          }`}
        >
          {selected ? selected.label : placeholder}
        </Text>
        <ChevronDown size={18} color="#4B5563" />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          onPress={() => setOpen(false)}
          className="flex-1 bg-black/50 justify-center items-center p-5"
        >
          <Pressable
            onPress={() => {}}
            className="w-full max-w-md bg-white rounded-2xl border border-brand-border p-4 shadow-xl"
          >
            <View className="flex-row items-center justify-between pb-3 mb-2 border-b border-gray-100">
              <Text className="text-sm font-black text-brand-black uppercase tracking-wider">
                {label}
              </Text>
              <TouchableOpacity
                onPress={() => setOpen(false)}
                accessibilityLabel="Cerrar selector"
                className="p-1 rounded-lg bg-gray-100"
              >
                <X size={16} color="#121212" />
              </TouchableOpacity>
            </View>

            <ScrollView className="max-h-72">
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => {
                      onSelect(opt.value);
                      setOpen(false);
                    }}
                    className={`flex-row items-center justify-between p-3.5 rounded-xl mb-1.5 border ${
                      isSelected
                        ? "bg-amber-50 border-amber-300"
                        : "bg-gray-50 border-transparent"
                    }`}
                  >
                    <View className="flex-1 mr-2">
                      <Text
                        className={`text-sm font-bold ${
                          isSelected ? "text-amber-900" : "text-brand-black"
                        }`}
                      >
                        {opt.label}
                      </Text>
                      {opt.description ? (
                        <Text className="text-[11px] text-brand-gray mt-0.5">
                          {opt.description}
                        </Text>
                      ) : null}
                    </View>
                    {isSelected ? <Check size={16} color="#A16207" /> : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
