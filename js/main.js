import { loadCatalog, forceReloadCatalog, fetchCatalogFromApi } from './api.js';
import {
  clearCart,
  changeQuantity,
  updateQuantityDirect,
  openCartModal,
  modifyCartQty,
  modifyCartQtyDirect,
  removeCartItem,
  closeCartModal,
  closeCartModalOnOverlay,
  copyCartToClipboard,
  sendWhatsAppOrder
} from './cart.js';
import {
  initTheme,
  toggleTheme,
  onSearchInput,
  clearSearchInput,
  resetAllFilters,
  updateRangeSliders,
  toggleCategoryFilter,
  filterCatalog,
  handleQtyClick,
  handleTouchStart,
  handleTouchEnd,
  moveSlide,
  openDetail,
  changeVariantQuantity,
  closeDetail,
  hideDetailView,
  openLightbox,
  closeLightbox,
  closeLightboxDirect,
  scrollToTop
} from './ui.js';

// Exponer handlers globales usados por atributos onclick/oninput en el HTML
Object.assign(window, {
  forceReloadCatalog,
  fetchCatalogFromApi,
  toggleTheme,
  onSearchInput,
  clearSearchInput,
  resetAllFilters,
  updateRangeSliders,
  toggleCategoryFilter,
  filterCatalog,
  handleQtyClick,
  handleTouchStart,
  handleTouchEnd,
  moveSlide,
  openDetail,
  changeVariantQuantity,
  closeDetail,
  changeQuantity,
  updateQuantityDirect,
  openCartModal,
  modifyCartQty,
  modifyCartQtyDirect,
  removeCartItem,
  closeCartModal,
  closeCartModalOnOverlay,
  clearCart,
  copyCartToClipboard,
  sendWhatsAppOrder,
  openLightbox,
  closeLightbox,
  closeLightboxDirect,
  scrollToTop
});

// Navegación por historial del navegador (botón Atrás)
window.addEventListener('popstate', () => {
  const lightboxModal = document.getElementById('lightboxModal');
  const cartModal = document.getElementById('cartModal');
  const detailView = document.getElementById('detailView');

  if (lightboxModal.classList.contains('active')) {
    lightboxModal.classList.remove('active');
    return;
  }

  if (cartModal.classList.contains('active')) {
    cartModal.classList.remove('active');
    filterCatalog();
    return;
  }

  if (detailView.classList.contains('active')) {
    hideDetailView();
  }
});

// Botón flotante para volver arriba
window.addEventListener('scroll', () => {
  const btn = document.getElementById('scrollTopBtn');
  if (!btn) return;
  if (window.scrollY > 300) {
    btn.classList.add('visible');
  } else {
    btn.classList.remove('visible');
  }
});

// Indicador de conexión a internet
window.addEventListener('offline', () => {
  document.getElementById('offlineBanner').classList.add('active');
});

window.addEventListener('online', () => {
  document.getElementById('offlineBanner').classList.remove('active');
});

// Arranque inicial
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  loadCatalog();
});
