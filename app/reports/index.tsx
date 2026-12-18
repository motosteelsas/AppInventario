import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { ArrowRightLeft, FileText, ShieldAlert } from "lucide-react-native";
import { useReportsScreen } from "@/features/reports/hooks/useReportsScreen";
import {
  ReportExportCard,
  ReportsSummaryCard,
} from "@/features/reports/components/ReportsSections";

export default function ReportsScreen() {
  const {
    canViewReports,
    kpis,
    totalInventoryCost,
    totalSaleValue,
    isLoading,
    isExporting,
    errorMessage,
    handleExportInventory,
    handleExportMovements,
  } = useReportsScreen();

  if (!canViewReports) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ShieldAlert size={48} color="#DC2626" />
        <Text className="text-brand-black font-black text-xl mt-3 text-center">
          Acceso Denegado
        </Text>
        <Text className="text-brand-gray text-xs text-center mt-1 mb-6">
          Su rol no tiene autorización para consultar reportes ejecutivos.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-brand-black px-6 py-3 rounded-xl"
        >
          <Text className="text-white font-bold text-xs">Regresar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#A16207" />
        <Text className="text-brand-gray text-xs mt-3">
          Calculando reportes y valorización...
        </Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-brand-surface">
      <View className="w-full max-w-7xl mx-auto p-4 md:p-8">
        <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
          <Text className="text-xl font-black text-brand-black">
            Centro de Reportes y Documentos
          </Text>
          <Text className="text-brand-gray text-xs mt-1">
            Genere y exporte informes oficiales en formato PDF con la identidad
            de Moto Steel.
          </Text>
        </View>

        {errorMessage ? (
          <View className="bg-red-50 border border-red-200 p-3.5 rounded-xl mb-4">
            <Text className="text-red-700 text-xs font-medium">
              {errorMessage}
            </Text>
          </View>
        ) : null}

        <ReportsSummaryCard
          kpis={kpis}
          totalInventoryCost={totalInventoryCost}
          totalSaleValue={totalSaleValue}
        />

        <Text className="text-sm font-bold text-brand-black uppercase tracking-wider mb-3">
          Documentos Disponibles para Exportación
        </Text>

        <ReportExportCard
          title="Existencias Actuales y Valorización"
          subtitle="Detalle producto por producto con costo promedio móvil y saldo"
          icon={<FileText size={20} color="#A16207" />}
          iconBgClass="bg-red-100"
          isExporting={isExporting}
          onExport={handleExportInventory}
        />

        <ReportExportCard
          title="Historial de Movimientos (Kardex)"
          subtitle="Entradas, salidas y ajustes con consecutivos, responsables y totales"
          icon={<ArrowRightLeft size={20} color="#121212" />}
          iconBgClass="bg-gray-100"
          isExporting={isExporting}
          onExport={handleExportMovements}
          containerClassName="mb-6"
        />
      </View>
    </ScrollView>
  );
}
