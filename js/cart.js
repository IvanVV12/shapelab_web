import { STORAGE_KEYS, WHATSAPP_NUMBER } from './config.js';
import { state } from './state.js';
import { escapeHtml, showToast } from './utils.js';
import { filterCatalog, getCardActionHtml, openDetail } from './ui.js';

export function saveCartToStorage() {
  localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(state.selectedProducts));
}

export function loadCartFromStorage() {
  const saved = localStorage.getItem(STORAGE_KEYS.CART);
  if (saved) {
    try {
      state.selectedProducts = JSON.parse(saved);
      const totalQty = state.selectedProducts.reduce((sum, p) => sum + p.qty, 0);
      const countEl = document.getElementById('cartCount');
      if (countEl) countEl.textContent = totalQty;
    } catch (e) {
      state.selectedProducts = [];
    }
  }
}

export function clearCart() {
  if (state.selectedProducts.length === 0) return;
  if (confirm('¿Estás seguro de que deseas vaciar tu lista de compras?')) {
    state.selectedProducts = [];
    localStorage.removeItem(STORAGE_KEYS.CART);
    document.getElementById('cartCount').textContent = 0;
    openCartModal();
    filterCatalog();
    if (state.activeDetailCardIdx !== null) openDetail(state.activeDetailCardIdx, false, false);
    showToast('Lista vaciada');
  }
}

export function getMaxAvailableStock(item, variantObj) {
  if (variantObj && variantObj.cantidad !== null && variantObj.cantidad > 0) {
    return variantObj.cantidad;
  }
  if (!variantObj && item.existencia !== null && item.existencia > 0) {
    return item.existencia;
  }
  return Infinity;
}

export function getItemQuantity(productId, variantId = null) {
  const uniqueKey = variantId ? `${productId}-${variantId}` : productId;
  const item = state.selectedProducts.find(p => p.uniqueKey === uniqueKey);
  return item ? item.qty : 0;
}

export function updateUIStates(cardIdx) {
  const countElem = document.getElementById('cartCount');
  const totalQty = state.selectedProducts.reduce((sum, p) => sum + p.qty, 0);
  countElem.textContent = totalQty;

  countElem.classList.add('pulse');
  setTimeout(() => countElem.classList.remove('pulse'), 200);

  const actionContainer = document.getElementById(`card-action-container-${cardIdx}`);
  if (actionContainer) actionContainer.innerHTML = getCardActionHtml(cardIdx);
  if (state.activeDetailCardIdx === cardIdx) openDetail(cardIdx, false, false);
}

export function changeQuantity(cardIdx, variantObj, delta) {
  const item = state.productsData[cardIdx];
  const uniqueKey = variantObj ? `${item.id}-${variantObj.id}` : item.id;
  const existing = state.selectedProducts.find(p => p.uniqueKey === uniqueKey);
  const maxStock = getMaxAvailableStock(item, variantObj);

  let unitNumericPrice = item.precioBase !== null ? item.precioBase : 0;
  if (variantObj) {
    if (variantObj.precio !== '' && !isNaN(variantObj.precio)) {
      unitNumericPrice = parseFloat(variantObj.precio);
    } else if (item.precioBase !== null) {
      unitNumericPrice = item.precioBase;
    }
  }

  if (existing) {
    const nextQty = existing.qty + delta;
    if (Number.isFinite(maxStock) && nextQty > maxStock) {
      showToast(`Stock máximo disponible: ${maxStock}`);
      return;
    }
    existing.qty = nextQty;
    if (existing.qty <= 0) {
      state.selectedProducts = state.selectedProducts.filter(p => p.uniqueKey !== uniqueKey);
      showToast('Eliminado de tu lista');
    }
  } else if (delta > 0) {
    if (Number.isFinite(maxStock) && delta > maxStock) {
      showToast(`Stock máximo disponible: ${maxStock}`);
      return;
    }
    state.selectedProducts.push({
      uniqueKey,
      productId: item.id,
      producto: item.producto,
      marca: item.marca,
      modelo: item.modelo,
      descripcion: item.descripcion,
      variantName: variantObj ? variantObj.variante : null,
      maxStock: Number.isFinite(maxStock) ? maxStock : null,
      unitPrice: unitNumericPrice,
      priceFormatted: `$${unitNumericPrice.toFixed(2)}`,
      qty: delta
    });
    showToast('✓ Agregado a tu lista');
  }

  saveCartToStorage();
  updateUIStates(cardIdx);
}

export function updateQuantityDirect(cardIdx, variantId, newQtyValue) {
  const item = state.productsData[cardIdx];
  const variantObj = (variantId !== null && variantId !== 'null')
    ? item.variants.find(v => v.id === variantId)
    : null;
  const uniqueKey = variantObj ? `${item.id}-${variantObj.id}` : item.id;
  const maxStock = getMaxAvailableStock(item, variantObj);

  let targetQty = parseInt(newQtyValue, 10);
  if (isNaN(targetQty) || targetQty <= 0) {
    state.selectedProducts = state.selectedProducts.filter(p => p.uniqueKey !== uniqueKey);
  } else {
    if (Number.isFinite(maxStock) && targetQty > maxStock) {
      targetQty = maxStock;
      showToast(`Ajustado al máximo disponible: ${maxStock}`);
    }

    let unitNumericPrice = item.precioBase !== null ? item.precioBase : 0;
    if (variantObj) {
      if (variantObj.precio !== '' && !isNaN(variantObj.precio)) {
        unitNumericPrice = parseFloat(variantObj.precio);
      } else if (item.precioBase !== null) {
        unitNumericPrice = item.precioBase;
      }
    }

    const existing = state.selectedProducts.find(p => p.uniqueKey === uniqueKey);
    if (existing) {
      existing.qty = targetQty;
    } else {
      state.selectedProducts.push({
        uniqueKey,
        productId: item.id,
        producto: item.producto,
        marca: item.marca,
        modelo: item.modelo,
        descripcion: item.descripcion,
        variantName: variantObj ? variantObj.variante : null,
        maxStock: Number.isFinite(maxStock) ? maxStock : null,
        unitPrice: unitNumericPrice,
        priceFormatted: `$${unitNumericPrice.toFixed(2)}`,
        qty: targetQty
      });
    }
  }

  saveCartToStorage();
  updateUIStates(cardIdx);
}

export function openCartModal() {
  const container = document.getElementById('cartItemsList');
  const totalContainer = document.getElementById('cartTotalContainer');
  const totalPriceElem = document.getElementById('cartTotalPrice');
  const actionsContainer = document.getElementById('modalActionsContainer');

  if (state.selectedProducts.length === 0) {
    container.innerHTML =
      '<p style="color: var(--text-muted); font-size: 15px; text-align: center; padding: 40px;">Tu lista está vacía actualmente.</p>';
    totalContainer.style.display = 'none';
    actionsContainer.style.display = 'none';
  } else {
    let html = '';
    let grandTotal = 0;

    state.selectedProducts.forEach(p => {
      const varText = p.variantName ? ` [${escapeHtml(p.variantName)}]` : '';
      const subtotal = p.unitPrice * p.qty;
      grandTotal += subtotal;
      const disablePlus = p.maxStock && p.qty >= p.maxStock ? 'disabled' : '';

      html += `
        <div class="cart-item-row">
          <div style="flex-grow:1; padding-right:10px;">
            <div style="font-weight: 700; font-size: 15px; color: var(--text-main);">${escapeHtml(p.producto)}${varText}</div>
            <div style="font-size: 13px; color: var(--text-muted); font-weight: 500;">${escapeHtml(p.marca || '')} ${escapeHtml(p.modelo || '')} · <span style="color:var(--primary); font-weight:bold;">${p.priceFormatted} c/u</span></div>
            <div style="font-size: 13px; font-weight: 800; color: var(--text-main); margin-top: 4px;">Subtotal: $${subtotal.toFixed(2)}</div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <div class="qty-control">
              <button type="button" class="qty-btn" onclick="modifyCartQty('${p.uniqueKey}', -1)">-</button>
              <input type="number" class="qty-input" value="${p.qty}" min="1" ${p.maxStock ? `max="${p.maxStock}"` : ''} onchange="modifyCartQtyDirect('${p.uniqueKey}', this.value)" onclick="this.select()">
              <button type="button" class="qty-btn" ${disablePlus} onclick="modifyCartQty('${p.uniqueKey}', 1)">+</button>
            </div>
            <button type="button" class="delete-item-btn" onclick="removeCartItem('${p.uniqueKey}')">✕</button>
          </div>
        </div>
      `;
    });
    container.innerHTML = html;
    totalPriceElem.textContent = `$${grandTotal.toFixed(2)} MXN`;
    totalContainer.style.display = 'flex';
    actionsContainer.style.display = 'flex';
  }

  document.getElementById('cartModal').classList.add('active');
  history.pushState({ view: 'cart' }, '', '#cart');
}

export function modifyCartQty(uniqueKey, delta) {
  const item = state.selectedProducts.find(p => p.uniqueKey === uniqueKey);
  if (item) {
    const nextQty = item.qty + delta;
    if (item.maxStock && nextQty > item.maxStock) {
      showToast(`Stock máximo disponible: ${item.maxStock}`);
      return;
    }
    item.qty = nextQty;
    if (item.qty <= 0) state.selectedProducts = state.selectedProducts.filter(p => p.uniqueKey !== uniqueKey);
  }
  saveCartToStorage();
  openCartModal();
  document.getElementById('cartCount').textContent = state.selectedProducts.reduce((sum, p) => sum + p.qty, 0);
  filterCatalog();
  if (state.activeDetailCardIdx !== null) openDetail(state.activeDetailCardIdx, false, false);
}

export function modifyCartQtyDirect(uniqueKey, newQtyValue) {
  const item = state.selectedProducts.find(p => p.uniqueKey === uniqueKey);
  if (item) {
    let target = parseInt(newQtyValue, 10);
    if (isNaN(target) || target <= 0) {
      state.selectedProducts = state.selectedProducts.filter(p => p.uniqueKey !== uniqueKey);
    } else {
      if (item.maxStock && target > item.maxStock) {
        target = item.maxStock;
        showToast(`Ajustado al máximo disponible: ${item.maxStock}`);
      }
      item.qty = target;
    }
  }
  saveCartToStorage();
  openCartModal();
  document.getElementById('cartCount').textContent = state.selectedProducts.reduce((sum, p) => sum + p.qty, 0);
  filterCatalog();
  if (state.activeDetailCardIdx !== null) openDetail(state.activeDetailCardIdx, false, false);
}

export function removeCartItem(uniqueKey) {
  state.selectedProducts = state.selectedProducts.filter(p => p.uniqueKey !== uniqueKey);
  saveCartToStorage();
  openCartModal();
  document.getElementById('cartCount').textContent = state.selectedProducts.reduce((sum, p) => sum + p.qty, 0);
  filterCatalog();
  if (state.activeDetailCardIdx !== null) openDetail(state.activeDetailCardIdx, false, false);
  showToast('Producto eliminado');
}

export function closeCartModal() {
  if (history.state && history.state.view === 'cart') {
    history.back();
  } else {
    document.getElementById('cartModal').classList.remove('active');
    filterCatalog();
  }
}

export function closeCartModalOnOverlay(event) {
  if (event.target.id === 'cartModal') closeCartModal();
}

export function generateOrderText() {
  if (state.selectedProducts.length === 0) return '';
  let text = 'Hola, me interesan los siguientes productos de su catálogo:\n\n';
  let grandTotal = 0;

  state.selectedProducts.forEach((p, idx) => {
    const variantText = p.variantName ? ` [${p.variantName}]` : '';
    const subtotal = p.unitPrice * p.qty;
    grandTotal += subtotal;
    text += `${idx + 1}. (*${p.qty}x*) *${p.producto}*${variantText} (${p.marca || ''} ${p.modelo || ''}) - Subtotal: $${subtotal.toFixed(2)}\n`;
  });

  text += `\n*Total estimado: $${grandTotal.toFixed(2)} MXN*\n`;

  const customNote = (document.getElementById('orderNoteInput')?.value || '').trim();
  if (customNote) {
    text += `\n*Nota:* ${customNote}\n`;
  }

  text += '\nQuedo a la espera de disponibilidad y detalles de entrega. ¡Gracias!';
  return text;
}

export function copyCartToClipboard() {
  const text = generateOrderText();
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showCopySuccess()).catch(() => fallbackCopyTextToClipboard(text));
  } else {
    fallbackCopyTextToClipboard(text);
  }
}

function fallbackCopyTextToClipboard(text) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  try {
    if (document.execCommand('copy')) showCopySuccess();
  } catch (err) {}
  document.body.removeChild(textArea);
}

function showCopySuccess() {
  const btn = document.querySelector('.modal-btn.copy-btn');
  if (!btn) return;
  const originalText = btn.innerHTML;
  btn.innerHTML = '✓ ¡Copiado!';
  btn.style.backgroundColor = 'var(--primary)';
  btn.style.color = 'white';
  showToast('✓ Lista copiada al portapapeles');
  setTimeout(() => {
    btn.innerHTML = originalText;
    btn.style.backgroundColor = '';
    btn.style.color = '';
  }, 2000);
}

export function sendWhatsAppOrder() {
  const message = state.selectedProducts.length === 0
    ? 'Hola, me gustaría obtener más información sobre los productos de su catálogo.'
    : generateOrderText();
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
