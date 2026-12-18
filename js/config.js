// Pega aquí la URL de implementación (/exec) de tu Web App de Google Apps Script:
export const CATALOG_API_URL = 'https://script.google.com/macros/s/AKfycbzjdweaSAI1ljZtkL4dK9HzFuY9I2MPJUj38980b28OflrW2oplV41HGE7c2jYYPJXJ/exec';

export const WHATSAPP_NUMBER = '5215516181426';

// Tiempo de caché local en milisegundos (1 hora = 3600000 ms)
export const CACHE_TTL_MS = 3600000;

export const STORAGE_KEYS = {
  THEME: 'theme',
  CART: 'selectedCartProducts',
  CATALOG_DATA: 'catalogCacheData',
  CATALOG_TIME: 'catalogCacheTime'
};

export const NO_IMAGE_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180" viewBox="0 0 240 180">' +
      '<rect width="240" height="180" fill="#e2e8f0"/>' +
      '<text x="120" y="96" font-family="sans-serif" font-size="14" fill="#64748b" text-anchor="middle">Sin Imagen</text>' +
    '</svg>'
  );
