import { STORAGE_KEYS, NO_IMAGE_URL } from './config.js';
import { state } from './state.js';
import {
  toSafeString,
  compareSpanishText,
  normalizeText,
  compactText,
  getQueryTokens,
  textMatchesSingleToken,
  textMatchesAllTokens,
  escapeHtml,
  showToast
} from './utils.js';
import { getMaxAvailableStock, getItemQuantity, changeQuantity } from './cart.js';

let lastClickTime = 0;
let touchStartX = 0;

// --- TEMA CLARO / OSCURO ---
export function initTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
  if (savedTheme) {
    document.documentElement.setAttribute('data-theme', savedTheme);
    document.getElementById('themeIcon').textContent = savedTheme === 'dark' ? '☀️' : '🌙';
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.getElementById('themeIcon').textContent = '☀️';
  }
}

export function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const nextTheme = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', nextTheme);
  localStorage.setItem(STORAGE_KEYS.THEME, nextTheme);
  document.getElementById('themeIcon').textContent = nextTheme === 'dark' ? '☀️' : '🌙';
}

// --- SKELETONS ---
export function renderSkeletons() {
  document.getElementById('catalog').innerHTML = `
    <div class="skeleton-card"></div>
    <div class="skeleton-card"></div>
    <div class="skeleton-card"></div>
    <div class="skeleton-card"></div>
  `;
}

// --- BUSCADOR Y FILTROS ---
export function toggleClearSearchButton() {
  const input = document.getElementById('searchInput');
  const btn = document.getElementById('clearSearchBtn');
  if (!input || !btn) return;
  btn.classList.toggle('visible', input.value.length > 0);
}

export function onSearchInput() {
  toggleClearSearchButton();
  filterCatalog();
  if (state.activeDetailCardIdx !== null) {
    openDetail(state.activeDetailCardIdx, false, false);
  }
}

export function clearSearchInput() {
  const input = document.getElementById('searchInput');
  if (!input) return;
  input.value = '';
  toggleClearSearchButton();
  filterCatalog();
  if (state.activeDetailCardIdx !== null) {
    openDetail(state.activeDetailCardIdx, false, false);
  }
  input.focus();
}

export function setTopBarDetailMode(isDetail) {
  const filtersContainer = document.getElementById('filtersContainer');
  const extraFiltersRow = document.getElementById('extraFiltersRow');
  const searchInput = document.getElementById('searchInput');

  if (filtersContainer) filtersContainer.style.display = isDetail ? 'none' : 'flex';
  if (extraFiltersRow) extraFiltersRow.style.display = isDetail ? 'none' : 'flex';
  document.body.classList.toggle('detail-mode', isDetail);

  if (searchInput) {
    searchInput.placeholder = isDetail
      ? 'Filtrar variantes de este producto...'
      : 'Buscar componente, valor o marca...';
  }
}

export function resetAllFilters() {
  const input = document.getElementById('searchInput');
  if (input) input.value = '';
  toggleClearSearchButton();

  state.selectedCategories.clear();
  updateCategoryChipsUI();

  const minRange = document.getElementById('minRange');
  const maxRange = document.getElementById('maxRange');
  if (minRange && maxRange) {
    minRange.value = 0;
    maxRange.value = state.absoluteMaxPrice;
    document.getElementById('minPriceLabel').textContent = '$0';
    document.getElementById('maxPriceLabel').textContent = `$${state.absoluteMaxPrice.toLocaleString()} MXN`;
  }

  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) sortSelect.value = 'alpha';

  filterCatalog();
  showToast('Filtros restablecidos');
}

export function initPriceSliders(maxLimit) {
  const minRange = document.getElementById('minRange');
  const maxRange = document.getElementById('maxRange');

  minRange.max = maxLimit;
  maxRange.max = maxLimit;
  maxRange.value = maxLimit;

  document.getElementById('maxPriceLabel').textContent = `$${maxLimit.toLocaleString()} MXN`;
}

export function updateRangeSliders(changed) {
  const minRange = document.getElementById('minRange');
  const maxRange = document.getElementById('maxRange');

  let minVal = parseFloat(minRange.value);
  let maxVal = parseFloat(maxRange.value);

  if (minVal > maxVal) {
    if (changed === 'min') {
      minRange.value = maxVal;
      minVal = maxVal;
    } else {
      maxRange.value = minVal;
      maxVal = minVal;
    }
  }

  document.getElementById('minPriceLabel').textContent = `$${minVal.toLocaleString()}`;
  document.getElementById('maxPriceLabel').textContent = `$${maxVal.toLocaleString()}`;

  filterCatalog();
}

export function buildCategoryFilters(categories) {
  const container = document.getElementById('filtersContainer');
  const sortedCats = Array.from(categories).sort((a, b) => compareSpanishText(a, b));

  const validNormalized = new Set(sortedCats.map(c => normalizeText(c)));
  Array.from(state.selectedCategories).forEach(sel => {
    if (!validNormalized.has(sel)) state.selectedCategories.delete(sel);
  });

  const isAllActive = state.selectedCategories.size === 0;
  let html = `<button type="button" class="filter-chip ${isAllActive ? 'active' : ''}" data-category="TODOS" onclick="toggleCategoryFilter('TODOS', this)">Todos</button>`;

  sortedCats.forEach(cat => {
    const normCat = normalizeText(cat);
    const isActive = state.selectedCategories.has(normCat);
    const safeAttr = escapeHtml(cat);
    const safeLabel = escapeHtml(cat);
    html += `<button type="button" class="filter-chip ${isActive ? 'active' : ''}" data-category="${safeAttr}" onclick="toggleCategoryFilter(this.dataset.category, this)">${safeLabel}</button>`;
  });

  container.innerHTML = html;
}

export function updateCategoryChipsUI() {
  const isAllActive = state.selectedCategories.size === 0;
  document.querySelectorAll('#filtersContainer .filter-chip').forEach(btn => {
    const catAttr = btn.dataset.category || '';
    if (catAttr === 'TODOS') {
      btn.classList.toggle('active', isAllActive);
    } else {
      btn.classList.toggle('active', state.selectedCategories.has(normalizeText(catAttr)));
    }
  });
}

export function toggleCategoryFilter(category) {
  if (category === 'TODOS') {
    state.selectedCategories.clear();
  } else {
    const normCat = normalizeText(category);
    if (state.selectedCategories.has(normCat)) {
      state.selectedCategories.delete(normCat);
    } else {
      state.selectedCategories.add(normCat);
    }
  }
  updateCategoryChipsUI();
  filterCatalog();
}

function getProductGeneralSearchableText(item) {
  const specsText = Array.isArray(item.generalSpecs)
    ? item.generalSpecs.map(s => `${s.especificacion || ''} ${s.descripcion || ''} ${s.und || ''}`).join(' ')
    : '';
  return `${item.tipo || ''} ${item.tipoId || ''} ${item.marca || ''} ${item.modelo || ''} ${item.descripcion || ''} ${item.producto || ''} ${specsText}`;
}

function getVariantSearchableText(variantObj) {
  const specsText = Array.isArray(variantObj.specs)
    ? variantObj.specs.map(s => `${s.especificacion || ''} ${s.descripcion || ''} ${s.und || ''}`).join(' ')
    : '';
  return `${variantObj.variante || ''} ${variantObj.descripcion || ''} ${specsText}`;
}

function variantMatchesTokens(variantObj, tokens) {
  if (!tokens || tokens.length === 0) return true;
  return textMatchesAllTokens(getVariantSearchableText(variantObj), tokens);
}

export function filterCatalog() {
  const queryTokens = getQueryTokens(document.getElementById('searchInput').value);
  const minPriceVal = parseFloat(document.getElementById('minRange').value) || 0;
  const maxPriceVal = parseFloat(document.getElementById('maxRange').value) || state.absoluteMaxPrice;
  const sortVal = document.getElementById('sortSelect').value;

  const filtered = state.productsData.filter(item => {
    if (item.existencia === null || item.existencia <= 0) return false;

    const matchesCategory =
      state.selectedCategories.size === 0 || state.selectedCategories.has(normalizeText(item.tipo));

    const generalText = getProductGeneralSearchableText(item);
    const matchMainText = textMatchesAllTokens(generalText, queryTokens);

    const matchedVariants = [];
    let matchCombinedWithVariant = false;

    if (queryTokens.length > 0 && item.variants && item.variants.length > 0) {
      item.variants.forEach(v => {
        if (v.cantidad !== null && v.cantidad <= 0) return;
        const combinedText = `${generalText} ${getVariantSearchableText(v)}`;
        if (textMatchesAllTokens(combinedText, queryTokens)) {
          matchedVariants.push(v);
          matchCombinedWithVariant = true;
        }
      });
    }

    item._matchedVariantHint =
      !matchMainText && matchedVariants.length > 0 ? toSafeString(matchedVariants[0].variante) : null;

    const matchText = queryTokens.length === 0 || matchMainText || matchCombinedWithVariant;

    let priceMatches = true;
    const prices = item.resolvedPrices;

    if (prices.length > 0) {
      const itemMin = Math.min(...prices);
      const itemMax = Math.max(...prices);
      priceMatches = itemMax >= minPriceVal && itemMin <= maxPriceVal;
    } else {
      priceMatches = minPriceVal === 0 && maxPriceVal === state.absoluteMaxPrice;
    }

    return matchesCategory && matchText && priceMatches;
  });

  if (sortVal === 'alpha') {
    filtered.sort((a, b) => compareSpanishText(a.producto, b.producto));
  } else if (sortVal === 'asc') {
    filtered.sort((a, b) => {
      const minA = a.resolvedPrices.length > 0 ? Math.min(...a.resolvedPrices) : 0;
      const minB = b.resolvedPrices.length > 0 ? Math.min(...b.resolvedPrices) : 0;
      return minA - minB;
    });
  } else if (sortVal === 'desc') {
    filtered.sort((a, b) => {
      const maxA = a.resolvedPrices.length > 0 ? Math.max(...a.resolvedPrices) : 0;
      const maxB = b.resolvedPrices.length > 0 ? Math.max(...b.resolvedPrices) : 0;
      return maxB - maxA;
    });
  }

  renderCatalogGrid(filtered);
}

// --- TARJETAS Y CONTROLES ---
export function getCardActionHtml(cardIdx) {
  const item = state.productsData[cardIdx];
  if (item.variants && item.variants.length > 0) {
    return `<button type="button" class="action-btn" onclick="openDetail(${cardIdx})">Opciones</button>`;
  }
  const qty = getItemQuantity(item.id, null);
  if (qty === 0) {
    return `<button type="button" class="action-btn" onclick="changeQuantity(${cardIdx}, null, 1)">+ Agregar</button>`;
  }
  return getQtyControlHtml(cardIdx, null, qty);
}

export function getQtyControlHtml(cardIdx, variantObj, qty) {
  const item = state.productsData[cardIdx];
  const maxStock = getMaxAvailableStock(item, variantObj);
  const varIdParam = variantObj ? `'${variantObj.id}'` : 'null';
  const disablePlus = Number.isFinite(maxStock) && qty >= maxStock ? 'disabled' : '';

  return `
    <div class="qty-control">
      <button type="button" class="qty-btn" onclick="handleQtyClick(${cardIdx}, ${varIdParam}, -1)">-</button>
      <input type="number" class="qty-input" value="${qty}" min="1" ${Number.isFinite(maxStock) ? `max="${maxStock}"` : ''}
        onchange="updateQuantityDirect(${cardIdx}, ${varIdParam}, this.value)" onclick="this.select()">
      <button type="button" class="qty-btn" ${disablePlus} onclick="handleQtyClick(${cardIdx}, ${varIdParam}, 1)">+</button>
    </div>
  `;
}

export function handleQtyClick(cardIdx, variantId, delta) {
  const now = Date.now();
  if (now - lastClickTime < 150) return;
  lastClickTime = now;

  const variantObj =
    variantId !== null && variantId !== 'null'
      ? state.productsData[cardIdx].variants.find(v => v.id === variantId)
      : null;
  changeQuantity(cardIdx, variantObj, delta);
}

export function renderCatalogGrid(items) {
  if (items.length === 0) {
    document.getElementById('catalog').innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 48px 20px;">
        <p style="font-size: 16px; font-weight: 700; color: var(--text-main); margin-bottom: 6px;">No se encontraron productos coincidentes</p>
        <p style="font-size: 13px; margin-bottom: 16px;">Intenta con otro término o restablece los filtros activos.</p>
        <button type="button" class="action-btn" onclick="resetAllFilters()">Restablecer filtros</button>
      </div>`;
    return;
  }

  let html = '';
  items.forEach(item => {
    const cardIdx = state.productsData.indexOf(item);
    const activeSlideIdx = state.currentIndices[cardIdx] || 0;
    let slidesHtml = '';
    item.fotos.forEach(f => {
      slidesHtml += `<img src="${f.url}" alt="${escapeHtml(item.producto)}" loading="lazy" onclick="openLightbox(event, '${f.url}', '${escapeHtml(f.titulo || item.producto)}')" onerror="this.src='${NO_IMAGE_URL}'">`;
    });

    const hasMultiple = item.fotos.length > 1;
    const dotsHtml = hasMultiple
      ? `<div class="carousel-dots" id="dots-${cardIdx}">${item.fotos
          .map((_, i) => `<span class="carousel-dot ${i === activeSlideIdx ? 'active' : ''}"></span>`)
          .join('')}</div>`
      : '';

    const stockHtml =
      item.existencia !== null ? `<div class="stock-tag">Existencia: <span>${item.existencia}</span></div>` : '';

    const variantHintHtml = item._matchedVariantHint
      ? `<div class="variant-match-pill">Variante: ${escapeHtml(item._matchedVariantHint)}</div>`
      : '';

    html += `
      <div class="card" id="card-box-${cardIdx}">
        <div>
          <div class="carousel-container" id="carousel-${cardIdx}"
            ontouchstart="handleTouchStart(event)"
            ontouchend="handleTouchEnd(event, ${cardIdx}, '')">
            <div class="carousel-slide" id="slide-${cardIdx}" style="transform: translateX(${-activeSlideIdx * 100}%);">${slidesHtml}</div>
            ${
              hasMultiple
                ? `
              <button type="button" class="carousel-btn prev-btn" onclick="moveSlide(event, ${cardIdx}, -1)">❮</button>
              <button type="button" class="carousel-btn next-btn" onclick="moveSlide(event, ${cardIdx}, 1)">❯</button>
              ${dotsHtml}
            `
                : ''
            }
            <div class="photo-title" id="title-${cardIdx}">${escapeHtml(item.fotos[activeSlideIdx]?.titulo || '')}</div>
          </div>
          <div class="card-content" onclick="openDetail(${cardIdx})">
            <span class="badge">${escapeHtml(item.tipo)}</span>
            <h3 class="title">${escapeHtml(item.producto)}</h3>
            <div class="brand">${escapeHtml(item.marca)} ${item.modelo ? '· ' + escapeHtml(item.modelo) : ''}</div>
            ${stockHtml}
            ${variantHintHtml}
          </div>
        </div>
        <div class="card-footer">
          <div class="price">${item.displayPrice}</div>
          <div id="card-action-container-${cardIdx}">${getCardActionHtml(cardIdx)}</div>
        </div>
      </div>
    `;
  });

  document.getElementById('catalog').innerHTML = html;
}

// --- CARRUSEL ---
export function handleTouchStart(event) {
  touchStartX = event.changedTouches[0].screenX;
}

export function handleTouchEnd(event, cardIdx, prefix = '') {
  const touchEndX = event.changedTouches[0].screenX;
  const diff = touchStartX - touchEndX;
  if (Math.abs(diff) > 35) {
    moveSlide(event, cardIdx, diff > 0 ? 1 : -1, prefix);
  }
}

export function moveSlide(event, cardIdx, direction, prefix = '') {
  if (event) event.stopPropagation();
  const key = prefix + cardIdx;
  const slide = document.getElementById(`${prefix}slide-${cardIdx}`);
  const titleElem = document.getElementById(`${prefix}title-${cardIdx}`);
  const dotsContainer = document.getElementById(`${prefix}dots-${cardIdx}`);
  const photos = state.productsData[cardIdx].fotos;
  const totalImages = photos.length;
  if (totalImages <= 1 || !slide) return;

  if (!state.currentIndices[key]) state.currentIndices[key] = 0;
  state.currentIndices[key] += direction;

  if (state.currentIndices[key] < 0) state.currentIndices[key] = totalImages - 1;
  else if (state.currentIndices[key] >= totalImages) state.currentIndices[key] = 0;

  const activeIdx = state.currentIndices[key];
  slide.style.transform = `translateX(${-activeIdx * 100}%)`;
  if (titleElem) titleElem.textContent = photos[activeIdx].titulo || '';
  if (dotsContainer) {
    dotsContainer.querySelectorAll('.carousel-dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === activeIdx);
    });
  }
}

// --- VISTA DETALLE ---
export function openDetail(cardIdx, resetScroll = true, pushState = true) {
  state.activeDetailCardIdx = cardIdx;
  setTopBarDetailMode(true);

  const item = state.productsData[cardIdx];
  const hasMultiple = item.fotos.length > 1;
  const rawQuery = document.getElementById('searchInput')?.value || '';
  const queryTokens = getQueryTokens(rawQuery);
  const activeSlideIdx = state.currentIndices['fullscreen-' + cardIdx] || 0;

  const generalNorm = normalizeText(getProductGeneralSearchableText(item));
  const generalComp = compactText(generalNorm);
  const variantSpecificTokens = queryTokens.filter(
    tok => !textMatchesSingleToken(generalNorm, generalComp, tok)
  );

  if (pushState) {
    history.pushState({ view: 'detail', cardIdx }, '', '#detail');
  }

  let slidesHtml = '';
  item.fotos.forEach(f => {
    slidesHtml += `<img src="${f.url}" alt="${escapeHtml(item.producto)}" onclick="openLightbox(event, '${f.url}', '${escapeHtml(f.titulo || item.producto)}')" onerror="this.src='${NO_IMAGE_URL}'">`;
  });

  const dotsHtml = hasMultiple
    ? `<div class="carousel-dots" id="fullscreen-dots-${cardIdx}">${item.fotos
        .map((_, i) => `<span class="carousel-dot ${i === activeSlideIdx ? 'active' : ''}"></span>`)
        .join('')}</div>`
    : '';

  let generalSpecsHtml = '';
  if (item.generalSpecs && item.generalSpecs.length > 0) {
    const specsItems = item.generalSpecs
      .map(
        s =>
          `<div class="spec-item"><span class="spec-name">${escapeHtml(s.especificacion)}:</span> ${escapeHtml(s.descripcion)} ${escapeHtml(s.und)}</div>`
      )
      .join('');
    generalSpecsHtml = `<div class="specs-section"><div class="section-title">Especificaciones Técnicas</div><div class="specs-list">${specsItems}</div></div>`;
  }

  let variantsHtml = '';
  if (item.variants && item.variants.length > 0) {
    const visibleVariants = item.variants
      .map((v, originalIdx) => ({ v, originalIdx }))
      .filter(({ v }) => (v.cantidad === null || v.cantidad > 0) && variantMatchesTokens(v, variantSpecificTokens));

    const variantCards = visibleVariants
      .map(({ v, originalIdx: vIdx }) => {
        const variantEffectivePrice = v.precio !== '' && !isNaN(v.precio) ? parseFloat(v.precio) : item.precioBase;
        const precioFormatted =
          variantEffectivePrice !== null && !isNaN(variantEffectivePrice) ? `$${variantEffectivePrice.toFixed(2)}` : '';
        const qty = getItemQuantity(item.id, v.id);

        let varSpecsHtml = '';
        if (v.specs && v.specs.length > 0) {
          const specChips = v.specs
            .map(
              s =>
                `<div class="spec-item"><span class="spec-name">${escapeHtml(s.especificacion)}:</span> ${escapeHtml(s.descripcion)} ${escapeHtml(s.und)}</div>`
            )
            .join('');
          varSpecsHtml = `<div class="variant-specs" style="margin-top:6px; display:flex; flex-wrap:wrap; gap:4px;">${specChips}</div>`;
        }

        let varPhotosHtml = '';
        if (v.fotos && v.fotos.length > 0) {
          const vImg = v.fotos[0].url;
          varPhotosHtml = `
            <div class="variant-carousel-box">
              <img src="${vImg}" onclick="openLightbox(event, '${vImg}', '${escapeHtml(v.variante)}')" onerror="this.src='${NO_IMAGE_URL}'">
            </div>`;
        }

        const varQtyControl =
          qty === 0
            ? `<button type="button" class="action-btn" onclick="changeVariantQuantity(${cardIdx}, ${vIdx}, 1)">+ Agregar</button>`
            : getQtyControlHtml(cardIdx, v, qty);

        const varStockHtml =
          v.cantidad !== null
            ? `<div style="font-size: 13px; color: var(--text-muted); font-weight: 700; margin-top: 2px;">Existencia: <span style="color: var(--primary);">${v.cantidad}</span></div>`
            : '';

        return `
          <div class="variant-card">
            <div class="variant-header">
              <div class="variant-info">
                <div class="variant-title">${escapeHtml(v.variante)}</div>
                ${v.descripcion ? `<div style="font-size: 14px; color: var(--text-muted); margin-top:2px;">${escapeHtml(v.descripcion)}</div>` : ''}
                ${varStockHtml}
                ${precioFormatted ? `<div class="variant-price">${precioFormatted}</div>` : ''}
              </div>
              <div>${varQtyControl}</div>
            </div>
            ${varPhotosHtml}
            ${varSpecsHtml}
          </div>
        `;
      })
      .join('');

    const variantsBody = variantCards
      ? `<div class="variants-container">${variantCards}</div>`
      : `<div style="padding: 16px; background: var(--bg-color); border-radius: var(--radius-md); border: 1px solid var(--border-color); text-align: center;">
           <p style="color: var(--text-muted); font-size: 14px; margin-bottom: 10px;">No hay variantes que coincidan con "${escapeHtml(rawQuery)}".</p>
           <button type="button" class="back-btn" onclick="clearSearchInput()">Ver todas las variantes</button>
         </div>`;

    variantsHtml = `
      <div style="margin-top: 14px;">
        <div class="variants-header-bar">
          <div class="section-title" style="margin-bottom: 0;">Opciones / Variantes</div>
        </div>
        ${variantsBody}
      </div>`;
  }

  let generalAddButtonHtml = '';
  if (!item.variants || item.variants.length === 0) {
    const qty = getItemQuantity(item.id, null);
    generalAddButtonHtml =
      qty === 0
        ? `<button type="button" class="action-btn" onclick="changeQuantity(${cardIdx}, null, 1)">+ Agregar</button>`
        : getQtyControlHtml(cardIdx, null, qty);
  }

  const detailStockRow =
    item.existencia !== null
      ? `<div class="detail-row"><span class="detail-label">Existencia:</span><span style="color:var(--primary); font-weight:700;">${item.existencia}</span></div>`
      : '';

  const detailHtml = `
    <div class="carousel-container fullscreen-carousel" id="fullscreen-carousel-${cardIdx}"
      ontouchstart="handleTouchStart(event)"
      ontouchend="handleTouchEnd(event, ${cardIdx}, 'fullscreen-')">
      <div class="carousel-slide" id="fullscreen-slide-${cardIdx}" style="transform: translateX(${-activeSlideIdx * 100}%);">${slidesHtml}</div>
      ${
        hasMultiple
          ? `
        <button type="button" class="carousel-btn prev-btn" onclick="moveSlide(event, ${cardIdx}, -1, 'fullscreen-')">❮</button>
        <button type="button" class="carousel-btn next-btn" onclick="moveSlide(event, ${cardIdx}, 1, 'fullscreen-')">❯</button>
        ${dotsHtml}
      `
          : ''
      }
      <div class="photo-title" id="fullscreen-title-${cardIdx}">${escapeHtml(item.fotos[activeSlideIdx]?.titulo || '')}</div>
    </div>
    <span class="badge">${escapeHtml(item.tipo)}</span>
    <h2 style="margin: 6px 0 10px 0; color: var(--text-main); font-size: 22px;">${escapeHtml(item.producto)}</h2>
    <div class="detail-row"><span class="detail-label">Marca:</span><span style="color:var(--text-main); font-weight:600;">${escapeHtml(item.marca || 'N/A')}</span></div>
    <div class="detail-row"><span class="detail-label">Modelo:</span><span style="color:var(--text-main); font-weight:600;">${escapeHtml(item.modelo || 'N/A')}</span></div>
    <div class="detail-row"><span class="detail-label">Descripción:</span><span style="color:var(--text-main); font-weight:600;">${escapeHtml(item.descripcion || 'N/A')}</span></div>
    ${detailStockRow}
    ${generalSpecsHtml}
    ${variantsHtml}
    <div style="display:flex; justify-content:space-between; align-items:center; margin-top: 24px; border-top: 1px solid var(--border-color); padding-top: 16px;">
      <div>
        <span class="detail-label" style="display:block; font-size:13px;">Precio Base:</span>
        <span class="price" style="font-size:22px;">${item.displayPrice}</span>
      </div>
      <div>${generalAddButtonHtml}</div>
    </div>
  `;

  document.getElementById('detailBody').innerHTML = detailHtml;
  document.getElementById('catalogContainer').style.display = 'none';
  document.getElementById('detailView').classList.add('active');

  if (resetScroll) window.scrollTo(0, 0);
}

export function changeVariantQuantity(cardIdx, variantIdx, delta) {
  const variantObj = state.productsData[cardIdx]?.variants?.[variantIdx] || null;
  changeQuantity(cardIdx, variantObj, delta);
}

export function closeDetail() {
  if (history.state && history.state.view === 'detail') {
    history.back();
  } else {
    hideDetailView();
  }
}

export function hideDetailView() {
  state.activeDetailCardIdx = null;
  setTopBarDetailMode(false);
  document.getElementById('detailView').classList.remove('active');
  document.getElementById('catalogContainer').style.display = 'block';
  filterCatalog();
  window.scrollTo(0, 0);
}

// --- LIGHTBOX Y SCROLL ---
export function openLightbox(event, url, caption) {
  if (event) event.stopPropagation();
  document.getElementById('lightboxImg').src = url;
  document.getElementById('lightboxCaption').textContent = caption;
  document.getElementById('lightboxModal').classList.add('active');
  history.pushState({ view: 'lightbox' }, '', '#lightbox');
}

export function closeLightbox(event) {
  if (event.target.id === 'lightboxModal') {
    history.back();
  }
}

export function closeLightboxDirect() {
  if (history.state && history.state.view === 'lightbox') {
    history.back();
  } else {
    document.getElementById('lightboxModal').classList.remove('active');
  }
}

export function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
