function doGet(e) {
  const payload = obtenerDatosDelInventario();
  const callback = e && e.parameter && e.parameter.callback ? e.parameter.callback : null;

  if (callback) {
    return ContentService
      .createTextOutput(`${callback}(${JSON.stringify(payload)});`)
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function obtenerDatosDelInventario() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const hojasALeer = [
      "inventario",
      "inventario_tipos",
      "inventario_fotos",
      "inventario_variantes",
      "inventario_especificaciones"
    ];
    const resultado = {};

    hojasALeer.forEach(nombreHoja => {
      try {
        const sheet = ss.getSheetByName(nombreHoja);
        if (!sheet) {
          resultado[nombreHoja] = [];
          return;
        }

        const lastRow = sheet.getLastRow();
        const lastCol = sheet.getLastColumn();

        if (lastRow < 2 || lastCol === 0) {
          resultado[nombreHoja] = [];
          return;
        }

        const rows = sheet.getRange(1, 1, lastRow, lastCol).getValues();
        const headers = rows[0].map(h => (h ? h.toString().trim().toLowerCase() : ''));
        const data = [];

        for (let i = 1; i < rows.length; i++) {
          const rowObj = {};
          let tieneDatos = false;

          for (let j = 0; j < headers.length; j++) {
            if (headers[j]) {
              const val = rows[i][j];
              rowObj[headers[j]] = (val !== undefined && val !== null) ? val : '';
              if (val !== '' && val !== null) tieneDatos = true;
            }
          }
          if (tieneDatos) data.push(rowObj);
        }

        resultado[nombreHoja] = data;
      } catch (err) {
        resultado[nombreHoja] = [];
      }
    });

    return { exito: true, datos: resultado };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}
