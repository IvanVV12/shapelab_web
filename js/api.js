import { CATALOG_API_URL, CACHE_TTL_MS, STORAGE_KEYS, NO_IMAGE_URL } from './config.js';
import { state } from './state.js';
import {
  toSafeString,
  compareSpanishText,
  escapeHtml,
  parseNumericField,
  isEnabled,
  showToast
} from './utils.js';
import { loadCartFromStorage } from './cart.js';
import {
  renderSkeletons,
  toggleClearSearchButton,
  initPriceSliders,
  buildCategoryFilters,
  filterCatalog
} from './ui.js';

export function updateLastSyncLabel(timestampMs, fromCache = false) {
  const el = document.getElementById('lastSyncInfo');
  if (!el || !timestampMs) return;
  const date = new Date(Number(timestampMs));
  const formatted = date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  el.textContent = `Última actualización: ${formatted}${fromCache ? ' (memoria local)' : ''}`;
}

export function forceReloadCatalog() {
  const icon = document.getElementById('reloadIcon');
  if (icon) icon.classList.add('spin');
  localStorage.removeItem(STORAGE_KEYS.CATALOG_DATA);
  localStorage.removeItem(STORAGE_KEYS.CATALOG_TIME);
  fetchCatalogFromApi(() => {
    if (icon) icon.classList.remove('spin');
    showToast('Catálogo actualizado');
  });
}

export function loadCatalog() {
  renderSkeletons();
  loadCartFromStorage();
  toggleClearSearchButton();

  const cachedData = localStorage.getItem(STORAGE_KEYS.CATALOG_DATA);
  const cacheTime = localStorage.getItem(STORAGE_KEYS.CATALOG_TIME);
  const now = Date.now();

  if (cachedData && cacheTime && (now - Number(cacheTime) < CACHE_TTL_MS)) {
    try {
      procesarDatosCatalogo(JSON.parse(cachedData));
      updateLastSyncLabel(cacheTime, true);
      return;
    } catch (e) {
      console.warn('Caché local inválida, consultando API:', e);
    }
  }

  fetchCatalogFromApi();
}

export async function fetchCatalogFromApi(onComplete) {
  if (!CATALOG_API_URL || CATALOG_API_URL.includes('PEGA_AQUI_TU_URL')) {
    if (onComplete) onComplete();
    document.getElementById('catalog').innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #ef4444;">
        <p style="font-weight: 700;">Falta configurar CATALOG_API_URL en js/config.js</p>
        <p style="font-size: 13px; color: var(--text-muted); margin-top: 6px;">Publica el script como Web App en Google Apps Script y pega su URL /exec.</p>
      </div>`;
    return;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(CATALOG_API_URL, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const respuesta = await res.json();
    if (onComplete) onComplete();

    if (respuesta && respuesta.exito) {
      const nowMs = Date.now();
      localStorage.setItem(STORAGE_KEYS.CATALOG_DATA, JSON.stringify(respuesta));
      localStorage.setItem(STORAGE_KEYS.CATALOG_TIME, String(nowMs));
      updateLastSyncLabel(nowMs, false);
    }

    procesarDatosCatalogo(respuesta);
  } catch (error) {
    clearTimeout(timeoutId);
    if (onComplete) onComplete();
    console.error('Error:', error);

    const msg = error.name === 'AbortError'
      ? 'La respuesta del servidor ha tardado más de lo esperado.'
      : (error.message || String(error));

    document.getElementById('catalog').innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #ef4444;">
        <p style="font-weight: 600;">Error de conexión con Google Sheets</p>
        <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">${escapeHtml(msg)}</p>
        <button type="button" onclick="fetchCatalogFromApi()" style="margin-top: 14px; padding: 10px 18px; background: var(--primary); color: #fff; border: none; border-radius: var(--radius-sm); cursor: pointer; font-weight: bold; min-height: 44px;">Reintentar</button>
      </div>`;
  }
}

function buildTipoLookup(rowsTipos) {
  const lookup = {};
  if (!Array.isArray(rowsTipos)) return lookup;

  rowsTipos.forEach(row => {
    if (!row) return;
    if (Object.prototype.hasOwnProperty.call(row, 'habilitar') && row.habilitar !== '' && row.habilitar !== null && row.habilitar !== undefined) {
      if (!isEnabled(row.habilitar)) return;
    }

    const rawId = row.id ?? row.id_tipo ?? row.idtipo ?? '';
    const cleanId = toSafeString(rawId);
    if (!cleanId) return;

    const label = toSafeString(
      row.tipo ?? row.nombre ?? row.descripcion ?? row.categoria ?? cleanId
    );

    lookup[cleanId] = label || cleanId;
  });

  return lookup;
}

function resolveTipoName(rawTipoValue, tipoLookup) {
  const cleanRaw = toSafeString(rawTipoValue);
  if (!cleanRaw) return 'General';
  if (tipoLookup && Object.prototype.hasOwnProperty.call(tipoLookup, cleanRaw)) {
    return toSafeString(tipoLookup[cleanRaw], cleanRaw) || 'General';
  }
  return cleanRaw;
}

function getResolvedPrices(item) {
  const prices = [];
  const base = item.precioBase !== null && !isNaN(item.precioBase) ? item.precioBase : null;

  if (item.variants && item.variants.length > 0) {
    item.variants.forEach(v => {
      if (v.cantidad !== null && v.cantidad <= 0) return;
      let p = (v.precio !== '' && !isNaN(v.precio)) ? parseFloat(v.precio) : null;
      if (p === null) p = base;
      if (p !== null && !isNaN(p) && p >= 0) prices.push(p);
    });
  }

  if (prices.length === 0 && base !== null && !isNaN(base)) {
    prices.push(base);
  }

  return prices;
}

function calculateDisplayPrice(item) {
  const prices = item.resolvedPrices;
  if (prices.length === 0) return 'Consultar precio';
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  if (minPrice === maxPrice) return `$${minPrice.toFixed(2)} MXN`;
  return `$${minPrice.toFixed(2)} - $${maxPrice.toFixed(2)} MXN`;
}

export function procesarDatosCatalogo(respuesta) {
  if (!respuesta || !respuesta.exito) {
    document.getElementById('catalog').innerHTML =
      '<p style="grid-column: 1/-1; text-align: center; color: #ef4444; padding: 30px;">Error al procesar las tablas.</p>';
    return;
  }

  const data = respuesta.datos || {};
  const rowsInv = data['inventario'] || [];
  const rowsTipos = data['inventario_tipos'] || [];
  const rowsFotos = data['inventario_fotos'] || [];
  const rowsVariantes = data['inventario_variantes'] || [];
  const rowsEspecs = data['inventario_especificaciones'] || [];

  if (rowsInv.length === 0) {
    document.getElementById('catalog').innerHTML =
      '<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px;">El inventario no contiene elementos.</p>';
    return;
  }

  const tipoLookup = buildTipoLookup(rowsTipos);

  // 1. Agrupar fotos por id_producto o id_variante
  const photosByProduct = {};
  const photosByVariant = {};

  rowsFotos.forEach(r => {
    const prodId = toSafeString(r.id_producto ?? r.idprod ?? '');
    const varId = toSafeString(r.id_variante ?? r.idvariante ?? '');
    if (!prodId) return;

    let fullUrl = NO_IMAGE_URL;
    const idDrive = toSafeString(r.id_drive ?? r.iddrive ?? '');
    const path = toSafeString(r.foto ?? r.imagen ?? '');

    if (idDrive) fullUrl = `https://lh3.googleusercontent.com/d/${idDrive}=s800`;
    else if (path.startsWith('http')) fullUrl = path;

    const photoObj = { titulo: toSafeString(r.titulo ?? ''), url: fullUrl };

    if (varId) {
      if (!photosByVariant[varId]) photosByVariant[varId] = [];
      photosByVariant[varId].push(photoObj);
    } else {
      if (!photosByProduct[prodId]) photosByProduct[prodId] = [];
      photosByProduct[prodId].push(photoObj);
    }
  });

  // 2. Agrupar especificaciones técnicas por producto o variante
  const generalSpecsMap = {};
  const variantSpecsMap = {};

  rowsEspecs.forEach(r => {
    const prodId = toSafeString(r.id_producto ?? r.idprod ?? '');
    const varId = toSafeString(r.id_variante ?? r.idvariante ?? '');
    if (!prodId) return;

    const specData = {
      especificacion: toSafeString(r.especificacion ?? ''),
      descripcion: toSafeString(r.descripcion ?? ''),
      und: toSafeString(r.und ?? '')
    };

    if (varId) {
      if (!variantSpecsMap[varId]) variantSpecsMap[varId] = [];
      variantSpecsMap[varId].push(specData);
    } else {
      if (!generalSpecsMap[prodId]) generalSpecsMap[prodId] = [];
      generalSpecsMap[prodId].push(specData);
    }
  });

  // 3. Agrupar variantes habilitadas por producto
  const variantsMap = {};
  rowsVariantes.forEach(r => {
    if (!isEnabled(r.habilitar)) return;

    const prodId = toSafeString(r.id_producto ?? r.idprod ?? '');
    const varId = toSafeString(r.id ?? '');
    if (!prodId) return;

    if (!variantsMap[prodId]) variantsMap[prodId] = [];
    variantsMap[prodId].push({
      id: varId,
      variante: toSafeString(r.variante ?? 'General') || 'General',
      descripcion: toSafeString(r.descripcion ?? ''),
      precio: r.precio !== '' && r.precio !== undefined && r.precio !== null ? parseFloat(r.precio) : '',
      cantidad: parseNumericField(r.cantidad),
      fotos: photosByVariant[varId] || [],
      specs: variantSpecsMap[varId] || []
    });
  });

  // 4. Construir arreglo final filtrando por habilitar y existencia/cantidad > 0
  state.productsData = [];
  const categories = new Set();
  let maxFoundPrice = 100;

  rowsInv.forEach(r => {
    if (!isEnabled(r.habilitar)) return;

    const cleanId = toSafeString(r.id ?? '');
    const producto = toSafeString(r.producto ?? r.nombre ?? '');
    if (!cleanId || !producto) return;

    const existenciaBase = parseNumericField(r.existencia);
    const itemVariants = variantsMap[cleanId] || [];

    const positiveVariants = itemVariants.filter(v => v.cantidad !== null && v.cantidad > 0);
    const hasPositiveVariantQty = positiveVariants.length > 0;
    const definedVariantQtys = itemVariants.map(v => v.cantidad).filter(c => c !== null);

    let existenciaFinal = null;
    if (existenciaBase !== null) {
      existenciaFinal = existenciaBase;
    } else if (definedVariantQtys.length > 0) {
      existenciaFinal = definedVariantQtys.reduce((sum, c) => sum + c, 0);
    }

    if ((existenciaFinal === null || existenciaFinal <= 0) && !hasPositiveVariantQty) {
      return;
    }

    const rawTipo = r.id_tipo ?? r.tipo ?? '';
    const tipo = resolveTipoName(rawTipo, tipoLookup);
    categories.add(tipo);

    const itemPhotos = photosByProduct[cleanId] && photosByProduct[cleanId].length > 0
      ? photosByProduct[cleanId]
      : [{ titulo: '', url: NO_IMAGE_URL }];

    const basePriceParsed = r.precio !== '' && r.precio !== undefined && r.precio !== null && !isNaN(r.precio)
      ? parseFloat(r.precio)
      : null;

    const item = {
      id: cleanId,
      tipoId: toSafeString(rawTipo),
      tipo,
      producto,
      marca: toSafeString(r.marca ?? ''),
      modelo: toSafeString(r.modelo ?? ''),
      descripcion: toSafeString(r.descripcion ?? ''),
      precioBase: basePriceParsed,
      existencia: existenciaFinal,
      fotos: itemPhotos,
      generalSpecs: generalSpecsMap[cleanId] || [],
      variants: itemVariants
    };

    item.resolvedPrices = getResolvedPrices(item);
    item.displayPrice = calculateDisplayPrice(item);

    item.resolvedPrices.forEach(p => {
      if (p > maxFoundPrice) maxFoundPrice = p;
    });

    state.productsData.push(item);
  });

  state.productsData.sort((a, b) => compareSpanishText(a.producto, b.producto));

  state.absoluteMaxPrice = Math.ceil(maxFoundPrice / 100) * 100;
  initPriceSliders(state.absoluteMaxPrice);

  buildCategoryFilters(categories);
  filterCatalog();
}
