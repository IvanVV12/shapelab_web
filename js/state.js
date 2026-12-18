export const state = {
  productsData: [],          // Lista normalizada de productos con fotos, specs y variantes
  selectedProducts: [],      // Productos agregados por el usuario a su lista de pedido
  activeDetailCardIdx: null, // Índice del producto abierto en vista detalle (o null)
  selectedCategories: new Set(), // Categorías seleccionadas (vacío = "Todos")
  absoluteMaxPrice: 10000,
  currentIndices: {}         // Índice actual del carrusel por tarjeta/vista
};
