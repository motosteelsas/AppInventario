jest.mock("@/features/products/services/productService", () => ({
  productService: {
    createProduct: jest.fn(),
    createProductWithVariants: jest.fn(),
  },
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { productService } from "@/features/products/services/productService";
import NewProductScreen from "@app/products/new";

describe("NewProductScreen (Producto Único y Producto con Variaciones)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
  });

  it("valida que el nombre del producto sea obligatorio", async () => {
    const { getByText } = await render(<NewProductScreen />);

    await fireEvent.press(getByText("Guardar Producto"));

    expect(getByText("El nombre del producto es obligatorio.")).toBeTruthy();
    expect(productService.createProduct).not.toHaveBeenCalled();
  });

  it("exige valor de costo mayor a 0 cuando se ingresa stock inicial en producto único", async () => {
    const { getByPlaceholderText, getAllByPlaceholderText, getByText } =
      await render(<NewProductScreen />);

    await fireEvent.changeText(
      getByPlaceholderText("Ej: Bomba delantera 3D"),
      "Espejo Rizoma"
    );

    // Los 3 campos numéricos en orden: [0] Costo, [1] Precio Venta, [2] Cantidad Stock
    const numericInputs = getAllByPlaceholderText("0");
    await fireEvent.changeText(numericInputs[2], "5");

    await fireEvent.press(getByText("Guardar Producto"));

    expect(
      getByText(
        "Si ingresa existencias iniciales, debe especificar el valor del costo unitario."
      )
    ).toBeTruthy();
    expect(productService.createProduct).not.toHaveBeenCalled();
  });

  it("crea correctamente un producto único enviando costo, precio de venta y stock inicial", async () => {
    (productService.createProduct as jest.Mock).mockResolvedValueOnce({ id: "p-1" });

    const { getByPlaceholderText, getAllByPlaceholderText, getByText } =
      await render(<NewProductScreen />);

    await fireEvent.changeText(
      getByPlaceholderText("Ej: Bomba delantera 3D"),
      "Bomba delantera"
    );
    await fireEvent.press(getByText("Yamaha"));
    await fireEvent.changeText(
      getByPlaceholderText("Ej: Pulsar NS 200, FZ 2.0, NMAX 155..."),
      "FZ 2.0"
    );
    const numericInputs = getAllByPlaceholderText("0");
    await fireEvent.changeText(numericInputs[0], "40000"); // Valor Costo
    await fireEvent.changeText(numericInputs[1], "75000"); // Precio Venta
    await fireEvent.changeText(numericInputs[2], "10"); // Cantidad Stock

    await fireEvent.press(getByText("Guardar Producto"));

    await waitFor(() => {
      expect(productService.createProduct).toHaveBeenCalledWith(
        "Bomba delantera",
        undefined,
        75000,
        40000,
        10,
        undefined,
        "Yamaha",
        "FZ 2.0"
      );
      expect(router.back).toHaveBeenCalled();
    });
  });

  it("permite crear múltiples variaciones con chips rápidos y valores base compartidos", async () => {
    (productService.createProductWithVariants as jest.Mock).mockResolvedValueOnce([
      { id: "v-1" },
      { id: "v-2" },
    ]);

    const { getByPlaceholderText, getByText, getAllByPlaceholderText } =
      await render(<NewProductScreen />);

    await fireEvent.changeText(
      getByPlaceholderText("Ej: Bomba delantera 3D"),
      "Bomba delantera 3D"
    );
    await fireEvent.press(getByText("Bajaj"));
    await fireEvent.changeText(
      getByPlaceholderText("Ej: Pulsar NS 200, FZ 2.0, NMAX 155..."),
      "Pulsar NS 200"
    );

    // Cambiar al modo Con Variaciones
    await fireEvent.press(getByText("Con Variaciones (Colores / Acabados)"));

    // Agregar 2 variaciones con los chips rápidos
    await fireEvent.press(getByText("Negro-Cromado"));
    await fireEvent.press(getByText("Negro-Azul"));

    // Aplicar precios base a todas
    await fireEvent.changeText(getByPlaceholderText("Ej: 45000"), "45000");
    await fireEvent.changeText(getByPlaceholderText("Ej: 75000"), "80000");
    await fireEvent.press(getByText("Aplicar a todas"));

    // Asignar stock inicial a cada variación (6 inputs con placeholder "0": 3 por fila)
    const numericInputs = getAllByPlaceholderText("0");
    await fireEvent.changeText(numericInputs[2], "4"); // Stock Negro-Cromado
    await fireEvent.changeText(numericInputs[5], "6"); // Stock Negro-Azul

    await fireEvent.press(getByText("Guardar 2 Variaciones"));

    await waitFor(() => {
      expect(productService.createProductWithVariants).toHaveBeenCalledWith(
        "Bomba delantera 3D",
        [
          {
            variant: "Negro-Cromado",
            initial_cost: 45000,
            sale_price: 80000,
            initial_quantity: 4,
          },
          {
            variant: "Negro-Azul",
            initial_cost: 45000,
            sale_price: 80000,
            initial_quantity: 6,
          },
        ],
        "Bajaj",
        "Pulsar NS 200"
      );
      expect(router.back).toHaveBeenCalled();
    });
  });

  it("rechaza variaciones duplicadas antes de enviar al servidor", async () => {
    const { getByPlaceholderText, getByText, getAllByPlaceholderText } =
      await render(<NewProductScreen />);

    await fireEvent.changeText(
      getByPlaceholderText("Ej: Bomba delantera 3D"),
      "Bomba delantera"
    );
    await fireEvent.press(getByText("Con Variaciones (Colores / Acabados)"));
    await fireEvent.press(getByText("Agregar variación"));

    const variantInputs = getAllByPlaceholderText("Ej: Negro-Cromado");
    await fireEvent.changeText(variantInputs[0], "Cromada");
    await fireEvent.changeText(variantInputs[1], "cromada");

    await fireEvent.press(getByText("Guardar 2 Variaciones"));

    expect(getByText('La variación "cromada" está duplicada.')).toBeTruthy();
    expect(productService.createProductWithVariants).not.toHaveBeenCalled();
  });
});
