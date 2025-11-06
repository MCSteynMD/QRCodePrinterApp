/* globals fabric, jspdf */
(function () {
  debugLog('QR Designer script starting...');
  const statusEl = document.getElementById('status');
  function setStatus(msg) { statusEl.textContent = msg || ''; }
  
  // Popup notification system
  function showPopup(message, type = 'success', duration = 3500) {
    // Remove existing popup if any
    const existingPopup = document.getElementById('qr-popup');
    if (existingPopup) {
      existingPopup.remove();
    }
    
    // Create popup element
    const popup = document.createElement('div');
    popup.id = 'qr-popup';
    popup.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      z-index: 10000;
      font-family: Inter, sans-serif;
      font-size: 14px;
      font-weight: 500;
      max-width: 300px;
      word-wrap: break-word;
      opacity: 0;
      transform: translateX(100%);
      transition: all 0.3s ease;
    `;
    popup.textContent = message;
    
    // Add to page
    document.body.appendChild(popup);
    
    // Animate in
    setTimeout(() => {
      popup.style.opacity = '1';
      popup.style.transform = 'translateX(0)';
    }, 10);
    
    // Auto remove
    setTimeout(() => {
      popup.style.opacity = '0';
      popup.style.transform = 'translateX(100%)';
      setTimeout(() => {
        if (popup.parentNode) {
          popup.parentNode.removeChild(popup);
        }
      }, 300);
    }, duration);
  }

  // Canvas setup
  const canvasEl = document.getElementById('c');
  const canvas = new fabric.Canvas('c', {
    backgroundColor: '#ffffff',
    preserveObjectStacking: true,
    selection: true
  });

  // Rulers
  const DPR = window.devicePixelRatio || 1;
  const hRuler = document.getElementById('hRuler');
  const vRuler = document.getElementById('vRuler');
  function drawRulers() {
    const hctx = hRuler.getContext('2d');
    const vctx = vRuler.getContext('2d');
    const hW = hRuler.clientWidth, hH = hRuler.clientHeight;
    const vW = vRuler.clientWidth, vH = vRuler.clientHeight;

    // scale for crisp lines
    [hRuler, vRuler].forEach((el) => {
      const ctx = el.getContext('2d');
      const w = el.clientWidth; const h = el.clientHeight;
      el.width = Math.floor(w * DPR);
      el.height = Math.floor(h * DPR);
      ctx.scale(DPR, DPR);
    });

    // Clear
    hctx.clearRect(0, 0, hW, hH);
    vctx.clearRect(0, 0, vW, vH);
    hctx.fillStyle = '#0b1220'; vctx.fillStyle = '#0b1220';
    hctx.fillRect(0, 0, hW, hH); vctx.fillRect(0, 0, vW, vH);
    hctx.strokeStyle = '#334155'; vctx.strokeStyle = '#334155';
    hctx.fillStyle = '#94a3b8'; vctx.fillStyle = '#94a3b8';
    hctx.font = '10px Inter'; vctx.font = '10px Inter';
    hctx.textBaseline = 'alphabetic';
    vctx.textBaseline = 'alphabetic';

    const pxPerCm = 37.8; // approx for screen; used for ruler spacing
    for (let x = 0; x < hW; x += pxPerCm) {
      hctx.beginPath(); hctx.moveTo(x + 0.5, hH - 8); hctx.lineTo(x + 0.5, hH); hctx.stroke();
      const cm = Math.round(x / pxPerCm);
      if (cm % 5 === 0) { hctx.fillText(String(cm), x + 2, 12); }
    }
    for (let y = 0; y < vH; y += pxPerCm) {
      vctx.beginPath(); vctx.moveTo(vW - 8, y + 0.5); vctx.lineTo(vW, y + 0.5); vctx.stroke();
      const cm = Math.round(y / pxPerCm);
      if (cm % 5 === 0) { vctx.save(); vctx.translate(2, y + 10); vctx.rotate(-Math.PI / 2); vctx.fillText(String(cm), 0, 0); vctx.restore(); }
    }
  }
  drawRulers();
  window.addEventListener('resize', drawRulers);

  // Collapsible panels
  Array.from(document.querySelectorAll('.sidebar .panel h2')).forEach((h) => {
    h.addEventListener('click', () => {
      const panel = h.parentElement;
      panel.classList.toggle('collapsed');
    });
  });

  // Runner default design size if no controls
  canvas.__designSize = { width: canvas.getWidth(), height: canvas.getHeight(), dpi: 300 };

  // Size presets
  const sizePresetEl = document.getElementById('sizePreset');
  const customSizeRow = document.getElementById('customSizeRow');
  const customWidthMmEl = document.getElementById('customWidthMm');
  const customHeightMmEl = document.getElementById('customHeightMm');
  const dpiSelectEl = document.getElementById('dpiSelect');
  const bgColorEl = document.getElementById('bgColor');
  function mmToPx(mm, dpi = 300) {
    // convert mm to pixels for canvas at chosen export DPI, but on-screen we'll scale to fit
    return Math.round((mm / 25.4) * dpi);
  }
  function setCanvasPreset(preset) {
    const designDpi = Number(dpiSelectEl.value) || 300;
    let wPx = 0, hPx = 0, labelName = '';
    switch (preset) {
      case 'Label100x50':
        wPx = mmToPx(100, designDpi); hPx = mmToPx(50, designDpi); labelName = '100x50 mm'; break;
      case 'Label50x30':
        wPx = mmToPx(50, designDpi); hPx = mmToPx(30, designDpi); labelName = '50x30 mm'; break;
      case 'Custom':
        wPx = mmToPx(Number(customWidthMmEl.value) || 100, designDpi);
        hPx = mmToPx(Number(customHeightMmEl.value) || 50, designDpi);
        labelName = `${Number(customWidthMmEl.value) || 100}x${Number(customHeightMmEl.value) || 50} mm`;
        break;
      case 'A4':
      default:
        wPx = mmToPx(210, designDpi); hPx = mmToPx(297, designDpi); labelName = 'A4';
    }
    // Store logical size for export
    canvas.__designSize = { width: wPx, height: hPx, dpi: designDpi };

    // Fit into current canvas element while keeping ratio
    const maxW = Math.min(900, window.innerWidth - 420);
    const maxH = Math.min(700, window.innerHeight - 140);
    const scale = Math.min(maxW / wPx, maxH / hPx);
    const viewW = Math.max(200, Math.floor(wPx * scale));
    const viewH = Math.max(150, Math.floor(hPx * scale));
    canvas.setWidth(viewW);
    canvas.setHeight(viewH);
    canvas.setZoom(scale);
    canvas.setBackgroundColor(bgColorEl.value || '#ffffff', undefined);
    canvas.requestRenderAll();
    setStatus(`Canvas: ${labelName} @ ${designDpi} DPI (scaled ${Math.round(scale * 100)}%)`);
  }
  if (sizePresetEl && customSizeRow && customWidthMmEl && customHeightMmEl && dpiSelectEl) {
    setCanvasPreset(sizePresetEl.value);
    function toggleCustomRow() { customSizeRow.style.display = sizePresetEl.value === 'Custom' ? 'flex' : 'none'; }
    toggleCustomRow();
    sizePresetEl.addEventListener('change', (e) => { toggleCustomRow(); setCanvasPreset(e.target.value); });
    dpiSelectEl.addEventListener('change', () => setCanvasPreset(sizePresetEl.value));
    const btnApply = document.getElementById('btnApplyCustom');
    if (btnApply) btnApply.addEventListener('click', () => setCanvasPreset('Custom'));
  } else {
    canvas.setBackgroundColor('#ffffff', undefined);
  }
  if (bgColorEl) bgColorEl.addEventListener('input', () => { canvas.setBackgroundColor(bgColorEl.value, undefined); canvas.requestRenderAll(); });

  // Runner: load template JSON
  const tplLoadRunner = document.getElementById('tplLoadRunner');
  const btnLoadRunnerTpl = document.getElementById('btnLoadRunnerTpl');
  let hasTemplateLoaded = false;
  let csvRows = [];
  const batchBtn = document.getElementById('btnBatchGenerate');
  function updateBatchReady() {
    if (batchBtn) batchBtn.disabled = !(hasTemplateLoaded && csvRows.length > 0);
  }
  // Disable generate by default until both inputs are loaded
  updateBatchReady();
  if (btnLoadRunnerTpl && tplLoadRunner) {
    btnLoadRunnerTpl.addEventListener('click', () => tplLoadRunner.click());
  }

  // Function to load template from JSON data
  function loadTemplateFromData(tpl) {
    debugLog('loadTemplateFromData called with:', tpl);
    debugLog('Canvas exists:', !!canvas);
    
    if (!canvas) {
      debugError('Canvas not initialized yet');
      return false;
    }
    
    try {
          if (tpl.design) {
        debugLog('Setting canvas design size:', tpl.design);
            canvas.__designSize = tpl.design;
            const maxW = Math.min(900, window.innerWidth - 420);
            const maxH = Math.min(700, window.innerHeight - 140);
            const scale = Math.min(maxW / tpl.design.width, maxH / tpl.design.height);
            canvas.setWidth(Math.floor(tpl.design.width * scale));
            canvas.setHeight(Math.floor(tpl.design.height * scale));
            canvas.setZoom(scale);
          }
          // Clear first, then set background so it isn't wiped
          canvas.clear();
          if (tpl.bg && bgColorEl) { bgColorEl.value = tpl.bg; }
          if (tpl.bg) { canvas.setBackgroundColor(tpl.bg, undefined); }
      debugLog('Loading objects:', tpl.objects?.length || 0);
      
      // Use a more robust approach to load objects
      if (tpl.objects && tpl.objects.length > 0) {
        fabric.util.enlivenObjects(tpl.objects, (objs) => { 
          debugLog('Enlivened objects:', objs.length);
            objs.forEach(o => canvas.add(o)); 
            canvas.requestRenderAll(); 
          if (typeof updateBorder === 'function') updateBorder(); 
          });
      }
      
      setStatus('Default template loaded.');
          hasTemplateLoaded = true;
      if (typeof updateBatchReady === 'function') updateBatchReady();
      debugLog('Template loading completed successfully');
      return true;
    } catch (err) { 
      debugError('Error in loadTemplateFromData:', err);
      setStatus('Error loading default template.'); 
      return false;
    }
  }

  // Default template data embedded as fallback
  const defaultTemplateData = {
    "version": 2,
    "design": {
      "width": 886,
      "height": 591,
      "dpi": 300
    },
    "bg": "#ffffff",
    "objects": [
      {
        "type": "image",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 500,
        "top": 40,
        "width": 266,
        "height": 304,
        "fill": "rgb(0,0,0)",
        "stroke": null,
        "strokeWidth": 0,
        "strokeDashArray": null,
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 0.81,
        "scaleY": 0.81,
        "angle": 0,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "cropX": 0,
        "cropY": 0,
        "excludeFromExport": false,
        "src": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAkACQAAD/4QB0RXhpZgAATU0AKgAAAAgABAEaAAUAAAABAAAAPgEbAAUAAAABAAAARgEoAAMAAAABAAIAAIdpAAQAAAABAAAATgAAAAAAAACQAAAAAQAAAJAAAAABAAKgAgAEAAAAAQAAAQqgAwAEAAAAAQAAATAAAAAA/+0AOFBob3Rvc2hvcCAzLjAAOEJJTQQEAAAAAAAAOEJJTQQlAAAAAAAQ1B2M2Y8AsgTpgAmY7PhCfv/iD/BJQ0NfUFJPRklMRQABAQAAD+BhcHBsAhAAAG1udHJSR0IgWFlaIAfpAAoAGQAMAAsAEmFjc3BBUFBMAAAAAEFQUEwAAAAAAAAAAAAAAAAAAAAAAAD21gABAAAAANMtYXBwbAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEWRlc2MAAAFQAAAAYmRzY20AAAG0AAAEvGNwcnQAAAZwAAAAI3d0cHQAAAaUAAAAFHJYWVoAAAaoAAAAFGdYWVoAAAa8AAAAFGJYWVoAAAbQAAAAFHJUUkMAAAbkAAAIDGFhcmcAAA7wAAAAIHZjZ3QAAA8QAAAAMG5kaW4AAA9AAAAAPm1tb2QAAA+AAAAAKHZjZ3AAAA+oAAAAOGJUUkMAAAbkAAAIDGdUUkMAAAbkAAAIDGFhYmcAAA7wAAAAIGFhZ2cAAA7wAAAAIGRlc2MAAAAAAAAACERpc3BsYXkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABtbHVjAAAAAAAAACcAAAAMaHJIUgAAABQAAAHka29LUgAAAAwAAAH4bmJOTwAAABIAAAIEaWQAAAAAABIAAAIWaHVIVQAAABQAAAIoY3NDWgAAABYAAAI8c2xTSQAAABQAAAJSZGFESwAAABwAAAJmbmxOTAAAABYAAAKCZmlGSQAAABAAAAKYaXRJVAAAABgAAAKoZXNFUwAAABYAAALAcm9STwAAABIAAALWZnJDQQAAABYAAALoYXIAAAAAABQAAAL+dWtVQQAAABwAAAMSaGVJTAAAABYAAAMuemhUVwAAAAoAAANEdmlWTgAAAA4AAANOc2tTSwAAABYAAANcemhDTgAAAAoAAANEcnVSVQAAACQAAANyZW5HQgAAABQAAAOWZnJGUgAAABYAAAOqbXMAAAAAABIAAAPAaGlJTgAAABIAAAPSdGhUSAAAAAwAAAPkY2FFUwAAABgAAAPwZW5BVQAAABQAAAOWZXNYTAAAABIAAALWZGVERQAAABAAAAQIZW5VUwAAABIAAAQYcHRCUgAAABgAAAQqcGxQTAAAABIAAARCZWxHUgAAACIAAARUc3ZTRQAAABAAAAR2dHJUUgAAABQAAASGcHRQVAAAABYAAASaamFKUAAAAAwAAASwAEwAQwBEACAAdQAgAGIAbwBqAGnO7LfsACAATABDAEQARgBhAHIAZwBlAC0ATABDAEQATABDAEQAIABXAGEAcgBuAGEAUwB6AO0AbgBlAHMAIABMAEMARABCAGEAcgBlAHYAbgD9ACAATABDAEQAQgBhAHIAdgBuAGkAIABMAEMARABMAEMARAAtAGYAYQByAHYAZQBzAGsA5gByAG0ASwBsAGUAdQByAGUAbgAtAEwAQwBEAFYA5AByAGkALQBMAEMARABMAEMARAAgAGEAIABjAG8AbABvAHIAaQBMAEMARAAgAGEAIABjAG8AbABvAHIATABDAEQAIABjAG8AbABvAHIAQQBDAEwAIABjAG8AdQBsAGUAdQByIA8ATABDAEQAIAZFBkQGSAZGBikEGgQ+BDsETAQ+BEAEPgQyBDgEOQAgAEwAQwBEIA8ATABDAEQAIAXmBdEF4gXVBeAF2V9pgnIATABDAEQATABDAEQAIABNAOAAdQBGAGEAcgBlAGIAbgD9ACAATABDAEQEJgQyBDUEQgQ9BD4EOQAgBBYEGgAtBDQEOARBBD8EOwQ1BDkAQwBvAGwAbwB1AHIAIABMAEMARABMAEMARAAgAGMAbwB1AGwAZQB1AHIAVwBhAHIAbgBhACAATABDAEQJMAkCCRcJQAkoACAATABDAEQATABDAEQAIA4qDjUATABDAEQAIABlAG4AIABjAG8AbABvAHIARgBhAHIAYgAtAEwAQwBEAEMAbwBsAG8AcgAgAEwAQwBEAEwAQwBEACAAQwBvAGwAbwByAGkAZABvAEsAbwBsAG8AcgAgAEwAQwBEA4gDswPHA8EDyQO8A7cAIAO/A7gDzAO9A7cAIABMAEMARABGAOQAcgBnAC0ATABDAEQAUgBlAG4AawBsAGkAIABMAEMARABMAEMARAAgAGEAIABjAG8AcgBlAHMwqzDpMPwATABDAER0ZXh0AAAAAENvcHlyaWdodCBBcHBsZSBJbmMuLCAyMDI1AABYWVogAAAAAAAA81EAAQAAAAEWzFhZWiAAAAAAAACD3wAAPb////+7WFlaIAAAAAAAAEq/AACxNwAACrlYWVogAAAAAAAAKDgAABELAADIuWN1cnYAAAAAAAAEAAAAAAUACgAPABQAGQAeACMAKAAtADIANgA7AEAARQBKAE8AVABZAF4AYwBoAG0AcgB3AHwAgQCGAIsAkACVAJoAnwCjAKgArQCyALcAvADBAMYAywDQANUA2wDgAOUA6wDwAPYA+wEBAQcBDQETARkBHwElASsBMgE4AT4BRQFMAVIBWQFgAWcBbgF1AXwBgwGLAZIBmgGhAakBsQG5AcEByQHRAdkB4QHpAfIB+gIDAgwCFAIdAiYCLwI4AkECSwJUAl0CZwJxAnoChAKOApgCogKsArYCwQLLAtUC4ALrAvUDAAMLAxYDIQMtAzgDQwNPA1oDZgNyA34DigOWA6IDrgO6A8cD0wPgA+wD+QQGBBMEIAQtBDsESARVBGMEcQR+BIwEmgSoBLYExATTBOEE8AT+BQ0FHAUrBToFSQVYBWcFdwWGBZYFpgW1BcUF1QXlBfYGBgYWBicGNwZIBlkGagZ7BowGnQavBsAG0QbjBvUHBwcZBysHPQdPB2EHdAeGB5kHrAe/B9IH5Qf4CAsIHwgyCEYIWghuCIIIlgiqCL4I0gjnCPsJEAklCToJTwlkCXkJjwmkCboJzwnlCfsKEQonCj0KVApqCoEKmAquCsUK3ArzCwsLIgs5C1ELaQuAC5gLsAvIC+EL+QwSDCoMQwxcDHUMjgynDMAM2QzzDQ0NJg1ADVoNdA2ODakNww3eDfgOEw4uDkkOZA5/DpsOtg7SDu4PCQ8lD0EPXg96D5YPsw/PD+wQCRAmEEMQYRB+EJsQuRDXEPURExExEU8RbRGMEaoRyRHoEgcSJhJFEmQShBKjEsMS4xMDEyMTQxNjE4MTpBPFE+UUBhQnFEkUahSLFK0UzhTwFRIVNBVWFXgVmxW9FeAWAxYmFkkWbBaPFrIW1hb6Fx0XQRdlF4kXrhfSF/cYGxhAGGUYihivGNUY+hkgGUUZaxmRGbcZ3RoEGioaURp3Gp4axRrsGxQbOxtjG4obshvaHAIcKhxSHHscoxzMHPUdHh1HHXAdmR3DHeweFh5AHmoelB6+HukfEx8+H2kflB+/H+ogFSBBIGwgmCDEIPAhHCFIIXUhoSHOIfsiJyJVIoIiryLdIwojOCNmI5QjwiPwJB8kTSR8JKsk2iUJJTglaCWXJccl9yYnJlcmhya3JugnGCdJJ3onqyfcKA0oPyhxKKIo1CkGKTgpaymdKdAqAio1KmgqmyrPKwIrNitpK50r0SwFLDksbiyiLNctDC1BLXYtqy3hLhYuTC6CLrcu7i8kL1ovkS/HL/4wNTBsMKQw2zESMUoxgjG6MfIyKjJjMpsy1DMNM0YzfzO4M/E0KzRlNJ402DUTNU01hzXCNf02NzZyNq426TckN2A3nDfXOBQ4UDiMOMg5BTlCOX85vDn5OjY6dDqyOu87LTtrO6o76DwnPGU8pDzjPSI9YT2hPeA+ID5gPqA+4D8hP2E/oj/iQCNAZECmQOdBKUFqQaxB7kIwQnJCtUL3QzpDfUPARANER0SKRM5FEkVVRZpF3kYiRmdGq0bwRzVHe0fASAVIS0iRSNdJHUljSalJ8Eo3Sn1KxEsMS1NLmkviTCpMcky6TQJNSk2TTdxOJU5uTrdPAE9JT5NP3VAnUHFQu1EGUVBRm1HmUjFSfFLHUxNTX1OqU/ZUQlSPVNtVKFV1VcJWD1ZcVqlW91dEV5JX4FgvWH1Yy1kaWWlZuFoHWlZaplr1W0VblVvlXDVchlzWXSddeF3JXhpebF69Xw9fYV+zYAVgV2CqYPxhT2GiYfViSWKcYvBjQ2OXY+tkQGSUZOllPWWSZedmPWaSZuhnPWeTZ+loP2iWaOxpQ2maafFqSGqfavdrT2una/9sV2yvbQhtYG25bhJua27Ebx5veG/RcCtwhnDgcTpxlXHwcktypnMBc11zuHQUdHB0zHUodYV14XY+dpt2+HdWd7N4EXhueMx5KnmJeed6RnqlewR7Y3vCfCF8gXzhfUF9oX4BfmJ+wn8jf4R/5YBHgKiBCoFrgc2CMIKSgvSDV4O6hB2EgITjhUeFq4YOhnKG14c7h5+IBIhpiM6JM4mZif6KZIrKizCLlov8jGOMyo0xjZiN/45mjs6PNo+ekAaQbpDWkT+RqJIRknqS45NNk7aUIJSKlPSVX5XJljSWn5cKl3WX4JhMmLiZJJmQmfyaaJrVm0Kbr5wcnImc951kndKeQJ6unx2fi5/6oGmg2KFHobaiJqKWowajdqPmpFakx6U4pammGqaLpv2nbqfgqFKoxKk3qamqHKqPqwKrdavprFys0K1ErbiuLa6hrxavi7AAsHWw6rFgsdayS7LCszizrrQltJy1E7WKtgG2ebbwt2i34LhZuNG5SrnCuju6tbsuu6e8IbybvRW9j74KvoS+/796v/XAcMDswWfB48JfwtvDWMPUxFHEzsVLxcjGRsbDx0HHv8g9yLzJOsm5yjjKt8s2y7bMNcy1zTXNtc42zrbPN8+40DnQutE80b7SP9LB00TTxtRJ1MvVTtXR1lXW2Ndc1+DYZNjo2WzZ8dp22vvbgNwF3IrdEN2W3hzeot8p36/gNuC94UThzOJT4tvjY+Pr5HPk/OWE5g3mlucf56noMui86Ubp0Opb6uXrcOv77IbtEe2c7ijutO9A78zwWPDl8XLx//KM8xnzp/Q09ML1UPXe9m32+/eK+Bn4qPk4+cf6V/rn+3f8B/yY/Sn9uv5L/tz/bf//cGFyYQAAAAAAAwAAAAJmZgAA8qcAAA1ZAAAT0AAAClt2Y2d0AAAAAAAAAAEAAQAAAAAAAAABAAAAAQAAAAAAAAABAAAAAQAAAAAAAAABAABuZGluAAAAAAAAADYAAK4UAABR7AAAQ9cAALCkAAAmZgAAD1wAAFANAABUOQACMzMAAjMzAAIzMwAAAAAAAAAAbW1vZAAAAAAAAAYQAACgZP1ibWIAAAAAAAAAAAAAAAAAAAAAAAAAAHZjZ3AAAAAAAAMAAAACZmYAAwAAAAJmZgADAAAAAmZmAAAAAjMzNAAAAAACMzM0AAAAAAIzMzQA/8AAEQgBMAEKAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMAAQEBAQEBAgEBAgMCAgIDBAMDAwMEBgQEBAQEBgcGBgYGBgYHBwcHBwcHBwgICAgICAkJCQkJCwsLCwsLCwsLC//bAEMBAgICAwMDBQMDBQsIBggLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLC//dAAQAEf/aAAwDAQACEQMRAD8A/l6h85qt7JSKntSrcYrUPlRja1f0DgcJGMVGcbM/Mq+IlzuxgiOXPel2yc1rNNAKYJIDXbLLqDd2Z/WJmXtkwOaXbJu61p7oKUtCOcU1lVB7C+szMoLJg80bZABzWn5kHpR5kHpSeV0FuP6xMzdsmcUbZMVpebAO1N86DHSp/s3D+Qe3qGftkyKNsnPNae+A04GEnGKpZXQYvrEzJ2yY60u2TjmtfEVNzDnGKHldAPrEzK2yZNJtkxWuBEegoxH0xUPAYa9roPrEzJ2yZxSbZCDzWztjzwKaREO1UssoPawfWZmRtkwOaXbJu61ploBzim+bB6Vf9k0ew/rEzN2yYPNLtk4rTV4X6CnZh9Kyll2GTs2g+sTMrbJmk2yY61q7oc5xSjyiOBU/UcL3Qe3mZW2TI5oCyZPNbAWNugp3lL6VSy/DPqhfWJmMFmIwDTik+eGqW4cLL5deofDH4SeKvivrsPh/wzs8+c4Xe2BQ8vwq3aLVeo9jyopP2apU37Ruav0n1v8A4JY/tNeH/D3/AAkuoQ262xTzAd/UD8a84+GX/BPr49/FrVL3SvCsETPYwNPIS3G1QScH8K550svj8VSJqpV3tFnxCQSetKNwHDV9UeFf2M/jP4w+KY+Eek2oOqsGIBB2/IcHmvO/jd+z/wDEH4A6uuiePIfKmckDAParp4bA1PgmmJzrLdHhsUl7b3YljbAzxX6peBta1I+CdHJmGTY2/wD6LWvywYyyRjb2r9GvAr3X/CEaN0/48bf/ANFrXhZngKSmrHVQrysf/9D+Yiz++K07msyz++K07mv6UqfxF6I/Kqnxsz8ZkxUuwg0kX+uq6wXvxXS6aerIcmkVdhxTShParJ2Coi+OBV80VoSmyExdzSCLIyKn35FJvqXODK94g2DtQI6sqQ5walG1eOtY8kG7j5nsV1iY8ip0ix1qUMtNZ1UVr7qRDbYxgq9KgJAOVPWmySqRmq5mFYVKsC4xbLinOakUE9azftGDTxdjPWinRpzXMW6ctzUCAc1HIn61XW65wamWQOQa2cIxWhlZ31IWQjrURQY4q/8AK3NHlLXHUxLQ0yvBFlT2qZojgZprSrD8tRm6Xsa1hShUipy3YO99BxiNAG0YaoWuV+8aiNypOcZqVh6d9yveNSPbkVZBU1kJcAHOKsJdjpXTTw9MzaZHc2ZmlLiug8JeP9e+G2oprOkFlkiOQQcYrAnvNi5FVZJIr20aKQYz3rCrhFJuxvSlY/rP/bN+IOt6P+wx8N/FmlyN5+qaUZJyDjnc/wDhUH/BLzxLF4g+E1prMwH2y5t2WVv4ipXufxr8M/ih+21qvjj4I6F8Krve0OiWv2dMnjGSeOfeqX7Pf7bet/BjwVBoWlI6FEK5U46jHrXyOKyicVaTu7s9SGK0P6u/Cvgr4e/DP4qx/GG7jiE0QKYZRj5jX4yf8F5L7T7bxl4TvdEs4lj1O3MpZVx1zXyTqv8AwUp8Tar4Bm8M3ayyXDy+YLgtyBzx1r5w/as/a11H9pGz0SPVLZw+jwCFWY5z79a6cswDjNSOarXbZ8a8+XyMH0r9GvAv/IkaN/142/8A6LWvzjVy8W4jFfo54F/5EjRv+vG3/wDRa1pm6tOKHh9mf//R/mIs/vitO5rMs/vitO5r+lKn8ReiPyqp8bKAO2TNWGJZdxNVxCZ5PLHelnTyQVJrStUcY6CjG9i5p9learcCzsY2dycAKCxJPsK7i4+EXxUgYBPDupyAjIKWcpH5ha6r9mjXbbTPjZ4WtbmNZEutTto2DgMCGcDuK/1Hvht8G/hfF4I0k/8ACPabIZLOBiXtIiSSgPda+DzniKWFkopXbPWwuB9of5Vp+FXxWB/5FnVv/AKb/wCIpD8KfiuenhnVv/AKb/4iv9ZZPg/8Lz/zLel/+AcX/wARUn/CnPhaf+Za0r/wDh/+Jr59cZVF9n8T1Fktz/Jpi+E/xYLhf+EZ1bnj/jym/wDiKbqPwu+KunagmnSeGdWZpF3Aiymx/wCg1/rKP8H/AIXr/wAy3pY/7c4v/iapaj8H/hoLdpY/DWlM4HGbOL/4itVxpU25PxInkh/ksa5oGu+G9q67bTWjv0SaNo2P4NisOK21jUXSHTLKe6dyBtijZyPwANf1df8ABTr/AIJ2+PvjX8fdFl8IaPHDZrct5gt08sYIPZQBX6cfsOf8EW/g78LtFtPGviKCSfWLhR58Uyb41I9AxP8AKvSlxTaN2zFZO77H8W3wz/Yw+OHxSEZ0bSrqESYwZbZwP1Ar748Ff8EJv2r/ABxZC9srm0gDYOJV2nn6uK/0F/CHwW+GvgjTU0zTtHslCjg/Z48/yrvrHwhoFqC1pbxoDzhUAH6V4tbiybbstDvpZMf57Wo/8G+H7XlhF50l/YMMdsf/AByvlr4pf8El/wBpX4ViQ6nELry858iIv0+hNf6ak3hrTH5aJT9VFc3N8P8AwjdXLNdafbTlhg+ZErfzFOjxhUgrWCtlDvof5Kvif4S/EHwfqTadrWk3kJXPzvbyKvHuRivP47poJngkQhkODkYr/UX/AGkf+Cf3wd+POnTWWo6ZBa+auN1vAiN09Riv5NP+CiH/AARL8WfBGCf4g/Buxlu9KiDTXrylsoOeg+b2r6TAcU06qSk7M8ivlsk9j+cyFTMoYMBnsaZdubXBc7u3FOvvBnjC18TRaTDbtunkEYHPU/hX7gfsT/8ABGf4pftBX9p4h8e2EsPhqTaTNGzbt3X2/nXt/wBqYdK85WOT6jI/Ee38K+L9e1GGy0XSry680cPDA8ij6lQRX2/8Lf8Agmx+0N8VVhfSrV7UTYx58LL1+pFf3sfsr/8ABLf4B/s+eF49K0yyW+ZwrO11CsjBh6Ft1foPpfwg8B6VFHBYabaxCLoVhRf5Cvjcbxeo1JKj8J7GGyiUoJs/z49N/wCCBn7XGrKHhvLNQfUD/wCLq9qn/BAH9rvRrYzzXtk4AzhQP/jlf6IkHhvSLcYjgjA/3BSTaFpNwPKeCM57bBXn/wCuVa+34nZ/Yp/l2fEf/gnD+0L8NfPOo2UlyLckMYYGbOPpmviHVfCvifQtRn07WrC5tGg6tNE0Y/8AHgK/1x734U+Br+3lt7vS7SUS9S8CN/MV+OP7av8AwSD+Fn7RFleT2tn9kmcMw+zRiPJP+7iu7D8Yzd09DmqZNY/zpY5o7r90hB9wcircMCsPJfvX3r+3F/wT68XfsR+JLjT5reUaKj/LLIWZixPvn+dfAhvRJtaPpiv0PKc1jWpwk3ujwK+H5JNIZ/ZkRkPm9BTmsoXULAMLV1bdpELZ606KMRrtr2cTRjONzk5mtCKO2jVPKcZSp12hCvp0qRwFqAsAD71x4emosHK5G33a/RjwL/yJGjf9eNv/AOi1r852+7X6MeBf+RI0b/rxt/8A0WtfP51/EXzO/DfCf//S/mIs/vitO5rMs/vitO5r+lKn8ReiPyqp8bK9r/x8g0y5t3llyeBmkjlWGbzGGQK0RdR3CkKuK6qig6bTepGq1R3/AMCAsfx48GALu/4m9r/6MFf6xPw5XPgnRT/0423H/bNa/wApD9nVbc/Hrwisq5xqtrj6+YK/1dvh1EV8C6NJn/lxt/8A0WtfjfGFCVKtHmW9z6rJW56I9ARegFObrUSNuFPJzyK+D5nzWPrYpLRjGcA4NMZlZcEcU2ZTUYBxtNTOrb3uhV43scveeAfCup3yajeWcUkkZyGIyc11sFha2yCO1UIo7Dim5KEEdKmWZQeBVqtePNfQHBCNEjfeFJkLwooIdm3A0KwHFNzurrYcUhpk2H5h1pN0Z56H1okQueDTfssnUmsYPm95Mqy6iZLnGOK5Hxn4G0Pxpoc+ia5bpcW867XjcZDD0NdqkTKM54pGlaIYbmt1WlD3kYSoQkfjlqX/AASO+CkvxOPxBSztvLeZZBbeX8qYNfqj4N+G3hXwNosWi+HbOK1giUYSMYHArtBcb2xirGGC/OaVXM69T3VqQsJTjqJbRbVKqMAVMV284pkRcck08lj3qPekry0ZrBRWiI2lcDaBSq6/eYUnQ/eoUK4yaz07mmhMhRxxUTqHyjjIpxTYfk49aWuiGxnONz84/wBv79jr4dftN/Cu+0PW7aGK4jR5lmK5Ysq5A/Sv8279qb4Rat8IfiVqHhm+tjbJDPKkWRjcinAP5V/rHavpFvqsUlvdjfGykEeuRX8bn/Bfv9knw5p3mfF3wtZrbxWFufNUDlmIzn9K+y4azPkmqbZ8vmWCndztofyNWkshtto54qzAWMYLdaztMkZyzNwD29K1BkHAHSv2TD1uemmj5OqrSEkbC81Wc5qZsueKBbM4PNF2mSrdSM8pX6M+Bf8AkSNG/wCvG3/9FrX5zumxdp7V+jHgX/kSNG/68bf/ANFrXzucO84s78P8J//T/mIs/vitO5rMs/vitO5r+lKn8ReiPyqp8bMuXvVmx6Gq0verNj0NaVeg/wDl2z2b9nf/AJL74R/7C1r/AOjBX+r/APDz/kn+jf8AXjb/APosV/lAfs7/APJffCP/AGFrX/0YK/1f/h5/yT/Rv+vG3/8ARYr8w4//AIlL0f6H1HDm7O0h+7Ui9/rUcP3akXv9a/NI/HI+snuhZACfxqBmUNtFSzDNQpAEbdnNYSV6dvMTjrzDZCsKF5CAPc1zd54u0HT2EdxcRrk45cCvhH9vz9sHQP2Y/AFxqN7cJFeSQl4Eb+Ij/wDVX8YHxt/4Lk/HPxL4gk0zQIYxAr/eR8HH4Cvqcs4fqYihzrY8vGZoqWiP9C5/GegIQq3UTZ9HU9fxretZ7e7CyxMGB9Dmv84HR/8Agsz8cvDkEXlN55DhjvkJ4zz2Nf1Q/wDBKv8A4KbaJ+1H4X+xeKLmOLUYmWJY1IOT0PpW2K4dqUaLmuhhhM0VSVmfvUqBTkVMGG3aapxTx3USyw8q3Iq2oycV8tCHLoe9e6uOwQhBqjOcEfStEjIxVZ0DcGqlqrBEzYpBI5UdRT7iZI48zsB9TirLKIVLYr8Uf+CmX/BQ/T/2XtJudL0+eM6lGMiNsdDXXgMFKrNQiceOxUacT9hZPGGg2twtpNdRIx9XA/rU8XjHQpphBFcxMxOBh1P9a/zkfiL/AMFtvj/4x8TSQQRrDah2XfHJg4/AV03g3/gtn8afDGu6c0+2W3ikHms8mePyr6SXDVTk57njwzTWx/o0p5Mx3qc59KtRoq8V+XX/AATs/bo8JftVfCfTde+1o2ozqWeNMYAABr9Q4pA4Djoa+YxWDdKbjJHsUK6miVlGM1HUzfdqGuZPl0O1DQuWOelfj1/wWQ+Dtn46/ZH8TXqxb5UiAH/fLV+wmDvr5A/bU0I+L/gdq/hll3LcIM/ka9DKZtYmLj3ODMkvYu5/leeKdCfw34huNKddvlvtxWWRtcg163+0pG2n/H3xH4eVQosrwoMfQV5A/wB7PrX9AZa/3SPzrEL3hE+9VqPvVRSA3NWFY9q6JvXU52QT9TX6KeBf+RI0b/rxt/8A0WtfnTL3r9FvAv8AyJGjf9eNv/6LWvnc3+OJ6OG+E//U/mIs/vitO5rMs/vitO5r+lKn8ReiPyqp8bMuXvVmx6Gq0verNj0NaVeg/wDl2z2b9nf/AJL74R/7C1r/AOjBX+r/APDz/kn+jf8AXjb/APosV/lAfs7/APJffCP/AGFrX/0YK/1f/h5/yT/Rv+vG3/8ARYr8w4//AIlL0f6H1HDm7O0h+7Ui9/rUcP3akXv9a/NI/HI+snuhlwxUcetQXG77MSpxU9wpbp61FcHbCc+lTTjdfMKjtA/iW/4OMvjJrM3ijw54ftGeGJA6OAeG+/X8p1lbRPcG8ddxev6L/wDg4eu2f4oaIvo7/wAmr+d/SWVrZQRX7/wvhYPA7dD86zWo/aDb+2gltsIgU+tfrB/wR2+LN/4N/az8NeGLIMLa6uMyID8rHI61+V90F8k4r7m/4JYzIn7a/hEL/wA9/wCq1pm+Gh9Wn6GOX1Gpn+nz4Tvl1HR4LpF2hlziupGe1cB8OnD+GLQ/7FegKcHNfg9dKM2j9Gw0r0kyao2GHFSE45qu5Ocg1zOWtjZI53xPdPa6XPcRnBVC1f54v/BdD4o63rn7W9/4fllfyPJB2k8ZzX+hT44l8vw9dNjP7pv5V/m5/wDBaS5Wb9tW/HfyR/OvueE6EZzd0fMZ1Jo/I+3sIodxYBixzTri0t5XTaoG3qPWtOGNiuetZs37pya/WamFprDLQ+UhVfOf08/8G7Hxavv+F8XngCTc1pbWG5I8/KCVf/Cv7prCTzLdHHdQa/z1P+Dd+8kH7XWpnP8Ay4D+Ulf6EmkNusYv9xf5CvxriWko1k0fZZXJtWNkjKVFU46CmkKxIr5CSuz6FMqs21q8X+Ntklx4PuWkGV28g/SvY5iRJj0ryz4zf8iRdf7v9K7crdsRH1OTMFeiz/LC/bH077J+1r45dD8v9otgfgK+e3fe2a+l/wBtLP8Aw1h44/7CDf8AoIr5lOccV+/5bL90j85xK94QAk5JqyuVFVxwMVOpyPpXTN6mDRDL3r9FvAv/ACJGjf8AXjb/APota/OiTnNfov4F/wCRI0b/AK8bf/0WteDm/wAUTuw3wn//1f5iLP74rTuax7aUKwz1rUaRZeGNf0ql7S1SO1j8qqq03cz5e9WbHoasRWkc7gM2AatrYx26MwbNW/fjzx2QnNcvL1PU/wBnf/kvvhH/ALC1r/6MFf6v/wAPP+Sf6N/142//AKLFf5O37P8AdRw/Hvwgc8nVrUf+RBX+sJ8OZN3gTRUP/Pjb/wDota/K+Oq8KlWmo9Ez6nh58rdzuYfu1Ivf60iLtFOAxX5sqkVNn1sldpoSQ4b8ap3p3QH6VZnyRkVQvNxtWbuK0w/bzMq6lyux/Al/wcOIw+KeiZ6B3/k1fzv6dMI7dQOtf0T/APBw/NZH4n6EqSZYu+R/31X851tFttlfNfvnDcpLCKPWx8DmdnJmtcT74SDX3N/wSyJP7bHhLH/Pf+or4HdvMXbmv0A/4Jd2lzF+2j4RlgXcPPyfzFVm1VqhKD3ObCRs7n+nF8NDnwvaf7lejYOM15r8LA7+FrUyDB2V6Wcj5a/C8V/FkvM/QcDL9xEe54xVZyOnepSSeTTAgJzXmzu5aHbFqxxPj4P/AMIzdD/pk38q/wA2n/gs8jL+2rqG7/niP51/pM+P8Dw5dsxwFibmv82r/gtTdWz/ALY9/cW7Bv3QGPxr9J4K+OSPmc7sflzZMvl81n3YQlsVZskYwbj1IzVO4UkkHtX6pjIT9jofGxsqmp+9H/BvBED+1zqf/XiP5SV/oUaQP9Bix/cX+Vf57/8AwbtwvJ+13qoj5I08HH4SV/oM6HLJ9hjEgwQqj9K/FeI1L2up9plMonQjgYpai3k800knrXyTqRTsz6NK5UlZTLk15X8Z/wDkR7r/AHf6V6tJDuORXknxiZf+EQuVnO1McmunK2vrCfmc+NV6TR/ltftokn9rDxx/2EG/9BFfMu7DYNfTH7bbqn7WPjf7IfMB1Bv/AEEV8yRqzY835Se1f0BlS56S5T87xStLUdjDCpkOKcI0bknmnBUHfmu2pRlHVnI5LoV5O9fov4F/5EjRv+vG3/8ARa1+clxIVDEdq/QjwLfP/wAIRo3yf8uNv3/6ZrXg5rFuUTvw0Xyn/9b+YSFIwctWirRY6Vur8MviZj/kAaj/AOAsv/xNTD4a/Esrg6DqP/gLL/8AE1+/4bNaaoJcx+aVsPJzMaNk3cdKilu2jyGBINdEvw3+JkfzHQNR/wDAWX/4mmaj8P8A4kQRqZNB1I59LWX/AOJqqGa0lQkr9SFg5NnSfASezPx78GmQhc6va4yf+mgr/WT+HP8AyJGir2+wW3/ota/ylf2dfgp8RfEXxz8I3Z0O/ijtdVtpXZ7aRQArg91Ff6s/wvuY7jwJo6orKY7K3QhhjkRqK/LeJ66q1VKJ9bleGcUeigL3NKAuajpy+vpXx3Irn0IS88Vl3Lg2zg8Vp7upNYl82bR9o9a3prUyrNuDsfwO/wDBwlo1svxR0a4LgnzHOP8Avqv520ZFs41Nf0h/8F+vh94y8VfE7RZ/DenXNysUj7/Lidx/F6A1/OhcfD/4l2jpayaBqJIOOLWX/wCJr9oyTH04UYpvofB46jJyZjXoRYty/LX3b/wS4n1OT9tPwikTkJ5/P5ivku8+E/xKnshImhahn0+yyf8AxNfd3/BL/wCHPxI0X9sXwpcappF5BbibLtJbyKByO5GKnNsdTktGZ4ejI/0t/hW5/wCEUtQ5ydlekMcnNeY/C0sPDNshBGEHWvTa/HsV/Gk/M+4wSaoRuFABLDBopWITDVwVFZ3R2ROL8fKH8MXqNwDC/Wv82P8A4LQWNtZ/tbXzIwYmMdPrX+kx4/IfwvecE5ifgV/nK/8ABY34W+Odc/asv9W0TSry4g8vrHA7jr6gGvteF8X7GTZ4Ob0uY/IWG8CxLx2qtcXaJlmXrXSj4Z/EtLJ7s6FqO2Pg/wCiy/8AxNVrzwF8RHt4z/wj+pHcP+fSX/4mv1Kpm1N4dK58tDBtzvY/dP8A4N4vMP7Wepz28nlk2AB/KSv9BzRVIsYi5ydi/wAq/wA/j/ggH4C8beHf2m73VdY0y7tYns1GZoXjHR/7wFf6BWinzNOhJHOxf5V+TcR141KiaPrMtw7gtTaBULzUZoor5Zwj1PdiIxwM1498aIVuvBN3Exxkd/pXrzyBOozXkfxi2N4OutylsjoB9a6sCoxqx9Tjxl3B2P8ALY/bWWCw/av8aqpB/wCJg3/oIr5qMkcp8z1r7G/bW+DvxEvv2o/G2r2Gj30sD37MpS3kYEYHotfLEHw0+JJhBTQNRx72sv8A8TX7TlGZ04QSufD4vDylIww8fYUxnQH5RXRj4a/Exemg6j/4Cy//ABNH/CsviaRuOg6j/wCAsv8A8TXZic6p9zljg5HETM6SlmyVJ6V+lPgT7H/whGjfuv8Alxt//Ra18DS/Cv4rXMscEOhagDIcDNrL/wDE1+oHgf4CfGOLwVo8UmnXAZbK3BHkP1Ea+1fOY/NIzknc9ahQajY//9f+0SX4B/BoH/kVdK/8BIv/AImmp8Avg0f+ZV0r/wABIv8A4mv5h/8AiJsvz83/AArxf++//tlIP+Dm69A/5J4v/ff/ANtrdYmTVkzzvqtNyP6f2+AXwYSPnwrpX/gJF/8AE1XT4CfBdj83hXSm+tpEf/Za/mKX/g5svZG2H4eqAf8Ab/8AttKP+Dmi9BP/ABb1eP8Ab/8AtlV7aa0uVPCxUlZH9Q1r8C/g9YSpcWfhnTIZFOVZLSNSCPoK9UtbaKzUWtuoVFAwAMYr+T7w3/wcW3fxK8Y6F4QPg1dPOo3sVuXD9PMYD/noa/q08NXZ1Xw9Zao3BuYI5cf76g/1rnqVZPQ66cFFG2AvrTWbNL5bf5//AF1A+c8VhzsuQSHHNQwYkymMinlWbg1W2vaRNJ1pe0lzFxScdTzfX/gt8PPEt6L/AF/SLS9dTkefAr/zBrFm+AHwXY7m8J6ST6/Y4j/7LX5G/twf8Fcrz9kbxCukt4e/tDzGYAlsdM/7Y9K/Ppv+Dme+tbeMxfD5ZWY4Pz9P/Ild8cTNpanDVwsW9j+nZfgD8Gy+/wD4RbS//ASPH/oNWLf4EfCuy1KPU9M8P6faTRfdeK2jRh9CBX8wU/8AwcxXyuC/w/VM/wC3/wDbK99/Zy/4Lw/8NBfE/TvAf/CMrYPettBD5PUf7ZpvEzWqZNPBw7H9L1lYxWMIhhAAAxxV7BxmuV8Ha8/iLQrfUZE2GRc4rrW4XFYc92digoxsiOnH7oFNocnjFRV2CmRT28dzCYpVBUjByK8e1f4KfDHVb46hrGhWF5KerTW6OT+JBr0XxPrL6HpE9+ibzGhbH0r+eL9qn/guRP8Asz/Euf4fS+FFv3iG7eWwTz/vitMLVl8KZz4ummtT9wz+z98Gby2e2PhbSgrdcWkX/wATV62/Z9+CsEKwnwppJ2+tnF/8TX8wVz/wc1X9nMIrf4drIp6kP0/8i1PH/wAHM91KhE3w/SMn1f8A+2VvUrTXutmFHDx5Uz+ozRvgv8NvDupHVPD2i2VhKRjNvAkZx/wECvVYkWFQqDAAxX4B/sNf8Fhf+GvviDJ4QTQl091jEhw2Tzn/AGj6V++Nhcm5tI5nGCyg/mK4a2Kk9GdlOKWxo+YMe/8An2o8w9/8/pUdGCelZRqyNRrSDdjFVbywt9RgNvcqGB7EZqVkbfmuH+IPiibwn4dn1SKPzWjGQtOFWSkynBNWZyTfAD4T/bJ7+58O6dcy3By7SW0bEn3JFInwC+DRXnwppI/7dIv/AImv53/jB/wcBXXwY+IeqeDZPCK3psZjEWL9cDP98V5RJ/wc23Yf5fh6pH+//wDba9BYmb1ucM8LC5/T2PgB8Gf+hV0r/wABIv8A4mrA+APwZ/6FXSv/AAEi/wDia/l7/wCIm++HP/CvF/77/wDttH/ETjf/APRPV/77/wDtlKVeXcqGFp9j+nG5+AHwZkkx/wAItpS46YtI/wD4mtWP4M/DeONY49EsQqgAAQJwB/wGv5gR/wAHLE99tQeA1Rn4Pz9P/IlfRujf8Fu7vVdHtNT/AOEZC/aYY5cbum9Qf7/vWvtJ2WpzKgruyP/Q/AgY6AU0qvpTwxAxT1+YZNawppSuzzP3ikRQBDICRUqFEYkjIoACMHNQmQoTjoa6JqDaaOqLclc9c+BUmiN8bvCcl9HnZqlsQfT5xX+ol8NNXs9S8D6Q9mwIFlbjg56IK/ypfC+qf2D4psPEKHD2U6TJ9UORX9mP/BMX/gqHB8SNUsPhp43vES4WNVHQDaowOTSlCDWhsnY/pnDnNNPWsLQtf0/X7NbywcOrDIIOetbTHA461zOKG3cdnHNU76VRbMW5GKfJMIoi0xAwMmvzp/bN/bf8G/s5eFrrUby7VXiXOAQT0zTUEYzm1sfzBf8ABcie2m+IlimQD5j9T/vV/PkifZgH/lX2R+2n+074j/ab+I0uva06tawTM1sV4+U+v518hFoPJVV5NDproZ+0b3K9wfti/vRmvu7/AIJk2emj9sPwrFcJuJm4/MV8NvK0fAHFfdP/AATUt0X9snwldj7wm/qKpQQKo0f6PXw+WOPw1bRxDChOldzXEfDyMt4ctpW/iSu4YYOBXPKDVRtbHTF80RKGOBmimseg7Vc1zIqEWji/HDhtBuFI4KNmv8+r/gsJHYx/tc30ES7W8nP61/oM+OF2eHbqReqxMf0r/PW/4K/fvv2sr7UH+/5W3261NCjJO46rTjY/LJJfIDAjNSy20d5DvK01o/k3etSi4aOPaK7JqL3OdTS0P3D/AOCBlrp5/ah1COSPc62QP6PX95eksr2EWOyL/Kv4Mv8Aggc5g/at1OdOWaxA5+klf3k6KhWwjz3UH9K55U47ji7s1xycU/ATmlVBwaSTtWfKjZCFlJ5FeXfFm3juvCdymOSP8a9Px8ua8s+Lcslv4TuZE7CrjCNyZuVtD/NY/bLtfO/ae8ZRSMCEvmwPwFfKskccTbF6V9PftjFn/ae8ayseft7fyFfMCnf84NbxjE4pzmM+WkAX0pxyp4o3tjFa8kCU6j2FtkRLgEnqa/ULwV5f/CG6R8w/48rf/wBAFflqYFZ8kmv0i8ERj/hC9I5P/Hlb/wDotaxqwlc66clbU//R/AepU6VFUqdK6DinuNmbamahuY90QKHmre3fxVK4WRGG0HArQqk9BlrFJtzJxXZ+DPGPiPwHq8WueHL2W2miYMHjbaeDnGa5oSK0AzwaZA0aJmQ8ehoNLn9i3/BL3/grBp/jyxtPh58TLiOz1GIrBbqxy0oXjJr+nHRNes9b0mDVImBScZUiv8pTw54o17wfrUPiTwxcNaXlucxyL1B9q/X/AOHH/Baz4w/CPwRB4W117vVJpovKSXd/qz69RUSjcLn9cH7dX7bXw+/Zv8J3dvreoR212FdFVuCWIwB+dfwi/td/tgePf2gfHVxeahcSLaFnVIw+UZM8HH0rnv2lv2rfiL+0jqkmq+MLya6ikYMEkOcEHPrXzbBDb3CCWUjcOOaVrGNR6ixiMQebctyR3qhtXf5iHINULk3E83lJnaDitBF8qJYj1FBBPOBivvH/AIJrf8nf+FP+u39RXwZO3QV95/8ABNb/AJO/8Kf9dv6igD/R9+Hv/IrWn+5XZuO9cV8PWU+F7QD+5XcEA8GsZbnZS+FEFRP98VLTSuWB9KcTeJynjj/kWLz/AK5NX+en/wAFeRn9qO9H/TP+tf6Ffjg48M3n/XJq/wA9T/grwf8AjKS+I/55/wBa1hsYVXofly/+pH4VXkwseasP/qR+FV3PyYps4z9xP+CCR3ftT6j/ANeS/wDs9f3raaB9hh/3F/lX8FX/AAQU4/am1H/ryX+T1/elpbhrCLH9xf5VEjoga46CmSdqeOgpknasToEBwv415T8YefB90f8AZ/pXqwIC815R8YSP+EPuvdauJM9j/NP/AGwv+TmfGv8A1/t/Ja+YIxhcV9PfthH/AIyZ8aj/AKf2/kK+YIs7ea3icExr/eptOf71Nq1saUxR1Ffo/wCB/wDkS9I/68rf/wBFrX5wDqK/R/wR/wAiXpH/AF5W/wD6LWrqblQ6n//S/AepU6VFUqdK6DinuKzFeRSeaafgHrSYWrbIjJ2IW2t1FRPDG67SKt4WjC0uZFczIywIAI6VBPFHc480Zx0q3haMLRzIOZjIztjEA+7SiNVGBTsClpNkt3FQmP7tVLqSQEMnWrVTwKrkh/SkBEsbXNtuT7wr7H/4J8+MtJ8H/tHaHq+tHEkE2VbOAORXx/Gy22R2qbQdSvvD2rprNiSjRnO4HBoA/wBRz4B+PNH8a+ArG90uQOxiDNhgf5V7lG0pOWPFfxX/APBLn/grNc+DddT4cfEu5jhhlK29qSQxbOPXFf2G/D34jaH8QNGi1LSpRJ5gzxj0rKe500paHo5beNwqksrtJtHQVOP3XHc1xnjPxlovgXSJdW1WURqq7uaIm5ifFvxNpvh/whd3N9KqKImJywFf58//AAVK8U+H/Gf7RF7qGjOJBtI3KwI6+1frh/wVB/4KxR2lzffDj4a3aTT5aGYcAqrdwRmv5WtZ8VeIfEusS6tqLNKZWJLMxY8nPetY7HLVkQKZNhD9jSs2I8U/JMWT1qOQ7Y+KbRij9xv+CCnP7Uuoj/pyX+T1/eboyldPiB/ur/Kv4MP+CCJ3/tT6gD/z5L/7PX962m/8eEP+4v8AKokdEDUHQUyTtTx0FMk7VidA3+D8a8l+MSE+EblvRf6V62Dhc15T8YefB90f9n+lXEmex/mmfth/8nNeND/0/t/IV8xRncuRX0/+2F/ycz41/wCv9v5LXzBH92t4nBMY/wB6m05/vU2rWxpTHLw1fo/4J/5EzSP+vK3/APRa1+b46iv0f8D/APIl6R/15W//AKLWqqrUqHU//9P8B6lTpUVSp0roOKe4+iiiqkZxCiiipGFFFFABRRRQAU+NwjcmmU1lDdaAEnkyeKapuJV2KuQadsWp45HjG1DQBQtH1fRNWt9X0ktHLA2/evBU+tf0q/8ABMn/AIKj2/gA2Xgn4o6kEiUKnnzt1LcYr+bOe6uVUqjcN1rHEAEscwHzRsHX2IORUON3c0jNJH+oDZ/tn/AiXRIdcn162W2aJWaQngEjNfzb/wDBVv8A4KraXqCN4A+El6t2lwrRPPA2CnXnrX83Z/aK+Lx0L/hG/wC1H+x4A2dsAYHevHZpJdSuXu7475HOSfenGNjV1kamv6nqnim9fW9ama4nl5Z35JqK0mtzbeXtANQAkJ5YPy1GqKnSqMJvm2A4wcetRufkpZlIhOw1C1wIIhvGSabM12P3K/4IKcftTaj/ANeS/wAnr+9LS3D2ERH9xf5V/Bl/wQLhdf2pdQvJv9W1kAB+D1/eXpRRLGLjA2r/ACqJM6qZsjoKZJ2ppcnpxSEnvWJ0pDgcLXk/xiYf8Ifde616dJKycda8l+Mrsngi7ucZ2r0H0rSK6mFSaWh/mt/thnH7TPjUf9P7fyFfMEWdvNfVH7Xpil/aQ8ZOVwzXrdfoK+WI1ZVw3WtUzklqMf71NqYoCc0bAKrmRcXYiXqK/R/wR/yJekf9eVv/AOi1r84F4av0g8E/8iZpH/Xlb/8Aota0qPYuHU//1PwHqVOlRVKnSug4p7j6KKKqRnEKKKKkYUUUUAFFFFABRRRQAUUUUANZA1M8pf8AI/8Ar08sB1pPMX/P/wCqgBvlL/kf/Xp6oFpPMX/P/wCqlDA9KAHUUUUANdGZDtpBbq6bpf4amCOYyyimK25Spq7NoR+iP/BMP9pS2/Z++PUmsanJ5dtNGkSn3O4f1r+/z9nX46eGvjN4Ng1jTblJCVReGHpX+XPatLpt79ss5GST1Xiv2I/4J3/8FFfE/wCz54otPCniy+b+yHfe80r5K5PTn61m1c3ps/0In2gBRyD6UuAvBrwf9nv45eBvjf4Es/EXhC8F2PJVpCOxP4mveJSGXcKxZ1KRWndIlMkhGAM8+1fmX+3F+2r4C+B/g28h1O5AYJkqCCelXP29P25PCn7NPg+6tbW5jbWFVh5L46Eda/hG/az/AGzPHf7TPi+7n1GVoow7osaOdpGfStYo46kveZ5B8cPGyfEb4xeIfGlkcwX9yZUPsQK8oyx+91qxYIun2cj3RyzDvVKKUTJ5i96ozJaKKKAIB1Ffo/4H/wCRL0j/AK8rf/0WtfnAvWv0f8EceC9IH/Tlb/8Aota3qPY0pn//1fwHqVOlRVKnSug4p7j6KKKqRnEKKKKkYUUUUAFFFFABRRRQAUUUUAIVB60mxadRQA3YtKFA6UtFABRRRQABm5XPFREMCcUpO1jR5n+f8iuiMW0BHtwcmkuWb7NujHzggjFTP0qn9q8qfaRxUNdhp2P1j/YD/wCCjvxB/Zw16CLVrye402Nxuty2FZR27V+5/wATf+C//hU+D3i0XRRHcTxsoZX5Qnv96v41pkikAkUc0nkxTJsueQaxcSlUaPr79qH9rLx5+0X48ufFGp6hK8E3AjY5A5r5BW2hSUzqMOTkn3ot7a3tU8q2GFqemS3fUWQmUbXORTERY12rwKdRQIKKKKAIF4av0g8Ec+DNIP8A05W//ota/N8dRX6P+B/+RL0j/ryt/wD0Wtb1FsaUz//W/AepEIA5qE789KMyAdK6UjklG5ZyKWoEDHkin/vKbVzNx5SSio/3lOG7HNFibjqKj/eUfvKOUdySimYYjmmfN6fpUN2JcrE1FQ/N6fpTwDtzijmQc67D6Kh+b0/Sj5vT9KOZBzrsTUVGAw5xR+8qkrjTJKKj/eU/5se9Ow7i0VH+8o/eUcoXEfrTKlIOMjrTNjVvGokrCuSkAjBqs8IL5HapNjelSYIHyjmockBFsdVyBUQw5w3FWP3lIFYc4qGgY9VCjAp1RHcOablqzbGieioQWp7ZHSjmQD6Kgy1KC2aOZAIvLYr9H/BHHgvSB/05W/8A6LWvzjWMFs9MV+j3gjy/+EL0j5v+XK3/APRa1U6uxtTi7H//1/wQAYcFadhv7hr+/s/8EI/2EwMnSZx/wIf4UxP+CEv7CbjK6VMR7Ov+FdCkjnsfwDbHJyFIFPy442mv7+P+HEn7Cf8A0CZ/++h/hUg/4IQfsJkcaTP/AN9D/Ck5IXJzH8Ae5/7pppV2OcEV/f6P+CEH7Cg66TN/32P8KT/hxF+wl20mc++4f4UcyD2R/ALlx/CaNz/3TX9/n/DiD9hQ9NJn/wC+h/hSf8OIP2FB97Spv++x/hS5kHsj+APbIxyAadlxwVNf39j/AIISfsJj/mEz/wDfY/wpT/wQm/YVxxpE+f8AeH+FJu4nSP4A8t/dNM2Sk7gOPSv7/h/wQl/YUHXSJ/8Avsf4Uv8Aw4m/YTJ/5BE+P98f4UifZH8AeWz9yjLY+4a/v6P/AAQn/YUx8ukz5/3x/hQP+CE/7CecHSZ/++x/hQP2R/AFskznBp25v7pr+/s/8EJP2EzwdJn/AO+x/hQf+CEH7CvbSZ/++x/hVKRSpH8Am5/7ppoSTO7Br+/0f8EIf2E+h0qbP++P8KT/AIcR/sJZx/ZM/wD30P8ACnzIPZH8Au5/7poy/wDcNf39n/ghB+woTxpM/wD32P8ACl/4cQfsKAc6TP8A99D/AApcyD2R/ACEkB3YNO3P/dNf39f8OI/2Es4/smf6bx/hR/w4i/YTJwulTZ/3x/hT5kHsj+AXL/3TTQrrzg1/f9/w4g/YUxzpM/8A30P8KQf8EIv2EycDSZ/++h/hRzIPZH8Am5/7poy/901/f4f+CD/7CvbSZ/8Avof4Uf8ADiD9hTGTpM//AH0P8KXMg9kfwBLHIDkjIp2Dj7tf39f8OJP2E8YOkzj/AIGP8Kcf+CEP7C3VdJn/AO+h/hUtj9mfwBFWPAWkEcinJXIr+/0f8EI/2FAD/wASqf3+cf4UL/wQl/YSbgaTP/32P8KA9mfwCYOPu0hVj0Wv7/D/AMEIv2Fj8w0qf/vsf4Uv/DiL9hQD/kEz/wDfQ/woD2Z/AELcyQyrE48zHA719v8AgjTNfHgvSAZD/wAeVv8A+i1r+wsf8EGv2DoXkubbSp/NP+2P8K7yw/4JA/s0afYw6fb6fII4I1jUbh0UYHb2qZFRVj//0P6GfGX/AAWP/Zc8HeO7r4beLNfitrxJPJ2YXO4/8CFfoX8JvjX4C8bfCo/Efw1ffatOEbyCU9wi7j3Nf5y37Sfw11jxn+1L4v8AE0c7J/Z1wZtvpj8K/o4/ZP8A2wdO8E/8E4bTRJCsl9IJ4Tk/N8yBa6LHPc/RLVf+C0v7LfhzxLc+E9e8QRQ3cMzx7ML/AAHB71+tngLxzpnjvwVp3jnQJBPY6lCJkk9VJNf5i2peBNYvvi5eeN9dLESXU0ixOOqu+a/0FvAfjYfD39gDR/FinyfsOirIB0/iNRU0ZpBnlvxt/wCCsn7NHwK+L1x8KfHevR2d8kqwbCFzuYkDqRX3/wDCP4p+G/in4Tj8V+C7gXljLgrJ9Rn3r+B34yfDLxF+1p8XvEHxgsIXmFshvQwG7/V5av6Hf+CIP7Q83i/4CT+CNXk230Es0aox+b5Nyj+VZ3L5kfpx+1D+3d8Iv2VrQy/FDU00+dk3xKQPmA+pFfJfwy/4LQ/spfFDxDZeGLfxFF9qvZBHEiheWP8AwKv5mv8AgpxrPxWsf2xdMh+L63LeHnmkObrHleVnjpziv6CP2OPhH/wT48c+DPCms+F59EOuWwV2SPf5hft2xmncXMfV/wAef+Cp/wCzr+z74rk8IeNdbjtpotpIYLnn6mvCNS/4Lq/sfw3CWlp4lhZ3AOML/wDFV6x+3N+w/wDCL4m6Fq3jXVtNtVnS0lkErKSSUQkV/Kn/AME2f2aPA/xx/a2HhLxDbwyWkV/cwbXBK4jl2j9KZLlqf133v/BTL9ni2+H58ctraeR5PmlsLjH518pQ/wDBej9jB5I9PTxRCbksAy4Xv/wKvg//AILNfAzTvgR8NtK0vwJarHZ/ZWE3kjC4Bbrmvnz/AIJw6H+wbrHwn0af4tRaOmrzKA7XO/zNxA9KZPMf0eWP/BQf4Gal8Hv+F4WWrq+nB9m/A25xn1xXyk//AAW4/ZEk1X954liVIGKycLwR/wACrzj9vjwl8F/Df7BVxa/B77K1kZ8q1tnbyPevwR/YY+Gn7NnjP9n7x3cfEXVLC31lLwi3E+7zMZPTANA+Y/sa/Z4/br+A37TkzxfDHWFv3gwXCgDGfoT619rTlI7eS63cKpb8hX8TH/BIPwv4t0H9oLxdZeGJ5JtNSZRE0f3CuF6V/Z94fF6vhZkv8mTy2zu69KltlqR+c3x+/wCCn37O/wCzb4w/4Rv4n64lhNtLbTtPHHqR615r4R/4LV/sR+JNZg0+LxZGWnbCjC8/+P1/P5/wWA03SdU/bv0nw1rFsn2eezywbp/yz/xr7R/aZ/4JW/De4/Yxt/jF4Cng0nUrTS1uF8lTvdyT6qaLsfMf0t6B8YPCnjTwd/wsPwJc/bLB4zLv7bQM56mvzP8AH3/BYv8AZ7+HvxDl+HfifWYbe7hBZkwuePxr8b/+CMX7Q3xHvfD3i74OeLbye6XSdKcI0pHUqf8ACvhHSfCPwv1/9v8AvX+LGr29vA0L5FznA+Y+gpXDmP61Pg9/wVT/AGT/AIuaoulaV4jR74tsSNQvP/j1erftHftn/Bz9mDSNL8VeOtWFrb62C0BfGGAz0yfav44/jd4A8NeH/wBsnwfpX7Mupx6nbXERaZbDpv8Al4OQOa/Q7/gsRDq1z+zx8MrDxajWlxbQMG83qTmT60czFzH9BsP7bvw51T4D2f7QGh36TaNel9s3GMIAT3I6NVr9k/8AbS+HP7Uumza14DvkvLeC4eB2XHDqSCOCe4r8IPC8lxB/wRw8LwaUnmrm4y6+nlxUv/BvXK0fw91VPN3qdXuM+x8ySndj5kf0rfHX4yaT8G/Bd34u1aRY4LaPezN0x+NeI/swftkeDf2kZZbXwpdJcNCu5guOB+BrxT/gq5HK/wCxz4sv7aXy3hsSVIr8bf8Ag3Pv9WvfEGuS6pO06/ZARu+lK4cx/Sz+0F8bfBHwK8Fv4u8a3gtLaM8scdR+Irw39mn9vf4NftF+EdT8T+D9US6g0ycwOygcEEjsfavn/wD4LIXFnH+yhcTygDMpXP1Ar8WP+CNNjPpv7N3jqW3zIZNUdhjtlnqtxOR+zVp/wVq/ZuPxlb4PSa7GNQmuvsojwud+M4+9X2X8e/2nPh3+z74It/GviC+EVtdP5SM2DluPU+9f573iLRvEI/av8XfEfTjIz+HtQ+0EL2wqj+tftD+1r8c5f2hv+CcngfVzfmDU2vt80ecuAPKPPX3pi5z+pj9mf9obwt+0H4Cl8Z+HbhZ7dJWQsuO2fT6V8n/tJf8ABU79nf8AZ78Qx+GNe1uOK4YlWVgvUfUivyM/Zq+OF58AP+CWGt+MdMuib6K+KKVOG5D1+dv/AATf/Za1/wDbn+I/iP4zfG7VHGl6VfFwt2NybGx6A8UD5j+hfwL/AMFh/wBnLxb4rtNFsNdiebUJVijXC8k/jX632nxD0u5tY7lJARIisPoRmvxrtv2bf2ANE8Sabb6Jrmiw6lp8ysFQPvLDp2r9UbHUPASWUKQ38JQIoUgnpjjtSkZxP//R81+EHhGw+KX7WfxV8IamFmdCUUH1OK+VviVf+OPhb8c4v2aNHLxWsE8TeUFOMO+P6V/T9+z5/wAEpb74aftP+JvjLeROINanEiksSCB7Vc+MH/BKFvG37ZNx8forXMEixBT2yjE9PxqvaTv8JDhHufgt+3H8Kf8AhUnibw7o1uohudQ0yG59OWRCf51+2n7Yv7RMfw0/4J1+GvByXKrc6toQjChuWO9u34V6F+3X/wAE5PFP7RfxA0LxNa22Z9L0+O0QKcLhFRef++awv2m/+CYPjf45eEPA2jTo5TwzB5ciq5A6v1Hf71Dcpa2FyxXU/AP9j74q/FfwJ8JtRlTRdRmh1OwlgEkcDlTuXHUD3r3X/gjD8XrvwB+1sPA/jHfZxTmaYwz/ACHLMT0P1r+sX9nD9mLRfh18A9O+GOp6Xan7LGyZaJCxyAOSRntX5Z/E7/gk9rM/7WaftBeD7cwIkPl4jOxeoPQYFTZ9hWXc+7P2zP2Wv2VP2s/CLn4kmxOpiLZavcTIu0Ef7Vfx5+M/DWsfsQftRaN4a+FV7E9ve6ksMX2Q71Uc/wB0+1f0NftX/sB/tPfE+XTrr4ftIPskIRgJnUZA9jXz5+z5/wAEcPinN8RrTxj8doCzafOs0DBy/wAw9c0Wl2C0e5+zX/Cba94j/ZGuNQ+ITm6vZLK4DPjH/LL8a/mx/wCCN8djB+2ZKyEEnVbwhQecGc1/Wt4z+DI1D4Ry+BNNj+Z4ZIgOn3021+RX7EX/AAS+8Q/s0/tAj4nXMLKTdTTjLEjEkm/pk1V32E4rueff8HA2qazD8PdN03TJfLW5tnDL6/er85f+CdX/AATz+BXxd+CuieKfGd9psOplPMcXEyI4YAHkE5r+gD/go1+xr4h/awttMhtot8tmhVQDgZOev51+OWgf8Ee/2kPCt9JD4aM0IxjYs7qoHsAcUXfYOVdz7e/bS+Fvg34K/sEXOhaNdW17brPgNbOrr09Rmv5lvgD+xz4k+JXwU8a/F7wfPGkOm3Tbo+rkknpz7V/UHL+wH8Y9V/ZFf4KeLA01y9wZPmkZzyPUmun/AGE/+CbWsfAb4NeKPh/4qgwNauPNCk7sjJ9frReXYOWPc/PH/gg98Q/B8fjLxN4R1PEWo2AVH3sAWb5egNf1k3momTSXnQFdyN1+lfzl/Aj/AIJRfEX4E/tJah8VPCERSz1G8WaT5yBtAHb8K/o3htZ7vSjbagoVihB2/Sl73YaS7n8QP/BYMXDft76Lf3squq2YGc9v3dfux+0D+0J8JvBn/BOSO2n1G2ub3+xFCwxzKX3ZPGBzmvn/AP4KHf8ABL/xf+0F8aYPH3giAytHBsyzEc/L/hXy/pH/AARZ+NPiie107x+9x/Zi/LIizuRt+hOKLS7B7vc+Wf8AgjD4U8ZeN/Gnj74i26PbWF1pjuvmKRkBT0NfJNx8BLH9of8A4KFan4QBjSYWcr7pCAMjdX9mf7Nn7Evg79nH4QXXgnwjAUkns3tySBk5GOtfmt8Gv+CVXifwx+2FP8ctUhKWUsTJuDHOSSf60rPsOy7n4L/sueH0/ZF/4KC+GvDHxAjPlzTu6S/dQIGXHPIr9ZP+C9virQvGXw+8BXNmAIJQ5R8/KR8/Q19Lftyf8EsvE3xt+MmhePfCFttg06Dy3kU7Gzx3H0rqv2tf+Cc/i79oj4PeCvh5qsRZvDsJjUqx3clup7/eqlBsnTufInhK6Hhr/gjh4Yht2Bjc3CDb7xxCuS/4ID+I/CHhnwHqsevX9vZF9XuG2zSKhOZJPXFfqXp3/BP/AFXTf2E9G/Zr8sm40wysFLHOWVAOf+A1+Pnhj/gjv+094Le6l8NRNbxvcPIAkzLwWJ7EU1BsLx7n7af8FUvGPhW+/Yk8ZyaNdw3eLE/6lw/8q/H7/g3o8Y+CtAtNQvdfvrfTmltAP38ix549yK+69N/YJ+Nepfs8a78M/FQaa41OARqrSM/86/PTwt/wRd/aF8HaaI/DqPbMBj93MyfyIo5WF49z9b/+CtuseGfE37LE9xY39vfWYlJHkyBxkAehr8lf+CN93Lrv7PfjVdBbyIotTdCG9Qz/AEr730D/AIJ8fFjUf2ZF+FHjrzJbvzWY7pWbgjHUmu9/Yf8A+CeHij9ln4U+IPCKQ7G1a7a4GSTnJY/1pPmWlh2j3Pwx/ZB+Gnh34wfGv43eEbu18y8afylc9NxEXtX55ftK+KPFP7PPxDf9nfWGZrLTJlCxqDtG5tv/ALLX9b/7GH/BO7Xfgb8avF/xG1m3Cr4huRMOc54Qf+y180ft+/8ABIDWP2hvjhefFLwfaB57uZHk5wNqsT2+tHvdgtHufIOlfD+Xxz/wSQ1p/DFuzzNfK+xV3N0cngVY/wCCLPxn8FQeCPF/wU8aTJYy3s4gP2lxGMgj+9iv3f8A2Pv2Om+EX7Pcvwi8SW4aOV9zK3zDoR3+tfkt8dP+CLHiux8ZX/i/4HLNFJfTNNJiRoxuPspou+wWj3Pyt/bp8BT/AAI/as0DUfBOq211a6vq0cRFq4fC5PXaa/pX8M2Nw3hvT2a4TJtoief9kV+POh/8EbP2l73x7oviTxpCZ4rO6SZi8rOQB35r+iPSP2ZpLLSbWzcNmKJEPPdQBW8qcbLUyhLc/9k="},
      ,{
        "type": "rect",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 220,
        "top": 40,
        "width": 240,
        "height": 240,
        "fill": "rgba(0,0,0,0)",
        "stroke": "#64748b",
        "strokeWidth": 1,
        "strokeDashArray": [6, 6],
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 1.01,
        "scaleY": 1.01,
        "angle": 0,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "rx": 0,
        "ry": 0,
        "_isQRPlaceholder": true,
        "qrKey": "Old Product Number",
        "excludeFromExport": false
      },
      {
        "type": "i-text",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 60,
        "top": 60,
        "width": 140.16,
        "height": 20.29,
        "fill": "#111827",
        "stroke": null,
        "strokeWidth": 1,
        "strokeDashArray": null,
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 2.06,
        "scaleY": 2.19,
        "angle": 89.97,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "fontFamily": "Inter",
        "fontWeight": "bold",
        "fontSize": 17.96,
        "text": " Old Product no:",
        "underline": false,
        "overline": false,
        "linethrough": false,
        "textAlign": "left",
        "fontStyle": "normal",
        "lineHeight": 1.16,
        "textBackgroundColor": "",
        "charSpacing": 0,
        "styles": [],
        "direction": "ltr",
        "path": null,
        "pathStartOffset": 0,
        "pathSide": "left",
        "pathAlign": "baseline",
        "excludeFromExport": false
      },
      {
        "type": "i-text",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 140,
        "top": 460,
        "width": 114.42,
        "height": 20.34,
        "fill": "#111827",
        "stroke": null,
        "strokeWidth": 1,
        "strokeDashArray": null,
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 2.2,
        "scaleY": 2.2,
        "angle": 0,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "fontFamily": "Inter",
        "fontWeight": "bold",
        "fontSize": 18,
        "text": "Bin Location:",
        "underline": false,
        "overline": false,
        "linethrough": false,
        "textAlign": "left",
        "fontStyle": "normal",
        "lineHeight": 1.16,
        "textBackgroundColor": "",
        "charSpacing": 0,
        "styles": [],
        "direction": "ltr",
        "path": null,
        "pathStartOffset": 0,
        "pathSide": "left",
        "pathAlign": "baseline",
        "excludeFromExport": false
      },
      {
        "type": "i-text",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 140,
        "top": 520,
        "width": 143.25,
        "height": 20.34,
        "fill": "#111827",
        "stroke": null,
        "strokeWidth": 1,
        "strokeDashArray": null,
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 2.2,
        "scaleY": 2.2,
        "angle": 0,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "fontFamily": "Inter",
        "fontWeight": "bold",
        "fontSize": 18,
        "text": "Purchase Order:",
        "underline": false,
        "overline": false,
        "linethrough": false,
        "textAlign": "left",
        "fontStyle": "normal",
        "lineHeight": 1.16,
        "textBackgroundColor": "",
        "charSpacing": 0,
        "styles": [],
        "direction": "ltr",
        "path": null,
        "pathStartOffset": 0,
        "pathSide": "left",
        "pathAlign": "baseline",
        "excludeFromExport": false
      },
      {
        "type": "i-text",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 140,
        "top": 402.96,
        "width": 147.84,
        "height": 20.34,
        "fill": "#111827",
        "stroke": null,
        "strokeWidth": 1,
        "strokeDashArray": null,
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 2.18,
        "scaleY": 2.18,
        "angle": 0,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "fontFamily": "Inter",
        "fontWeight": "bold",
        "fontSize": 18,
        "text": "Product number:",
        "underline": false,
        "overline": false,
        "linethrough": false,
        "textAlign": "left",
        "fontStyle": "normal",
        "lineHeight": 1.16,
        "textBackgroundColor": "",
        "charSpacing": 0,
        "styles": [],
        "direction": "ltr",
        "path": null,
        "pathStartOffset": 0,
        "pathSide": "left",
        "pathAlign": "baseline",
        "excludeFromExport": false
      },
      {
        "type": "textbox",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 54.08,
        "top": 360,
        "width": 191.57,
        "height": 18.04,
        "fill": "#111827",
        "stroke": null,
        "strokeWidth": 1,
        "strokeDashArray": null,
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 1.86,
        "scaleY": 1.81,
        "angle": 89.98,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "fontFamily": "Inter",
        "fontWeight": "normal",
        "fontSize": 15.964444444444444,
        "text": "{{Old Product Number}}",
        "underline": false,
        "overline": false,
        "linethrough": false,
        "textAlign": "left",
        "fontStyle": "normal",
        "lineHeight": 1.2,
        "textBackgroundColor": "",
        "charSpacing": 0,
        "styles": [],
        "direction": "ltr",
        "path": null,
        "pathStartOffset": 0,
        "pathSide": "left",
        "pathAlign": "baseline",
        "minWidth": 20,
        "splitByGrapheme": false,
        "_isPlaceholder": true,
        "placeholderKey": "Old Product Number",
        "excludeFromExport": false
      },
      {
        "type": "textbox",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 480,
        "top": 400,
        "width": 243.48,
        "height": 20.34,
        "fill": "#111827",
        "stroke": null,
        "strokeWidth": 1,
        "strokeDashArray": null,
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 2.2,
        "scaleY": 2.2,
        "angle": 0,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "fontFamily": "Inter",
        "fontWeight": "normal",
        "fontSize": 18,
        "text": "{{New Product Number}}",
        "underline": false,
        "overline": false,
        "linethrough": false,
        "textAlign": "left",
        "fontStyle": "normal",
        "lineHeight": 1.2,
        "textBackgroundColor": "",
        "charSpacing": 0,
        "styles": [],
        "direction": "ltr",
        "path": null,
        "pathStartOffset": 0,
        "pathSide": "left",
        "pathAlign": "baseline",
        "minWidth": 20,
        "splitByGrapheme": false,
        "_isPlaceholder": true,
        "placeholderKey": "New Product Number",
        "excludeFromExport": false
      },
      {
        "type": "textbox",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 140,
        "top": 300,
        "width": 260.71,
        "height": 13.56,
        "fill": "#111827",
        "stroke": null,
        "strokeWidth": 1,
        "strokeDashArray": null,
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 2.68,
        "scaleY": 2.86,
        "angle": 0,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "fontFamily": "Inter",
        "fontWeight": "normal",
        "fontSize": 12,
        "text": "{{Description}}",
        "underline": false,
        "overline": false,
        "linethrough": false,
        "textAlign": "left",
        "fontStyle": "normal",
        "lineHeight": 1.2,
        "textBackgroundColor": "",
        "charSpacing": 0,
        "styles": [],
        "direction": "ltr",
        "path": null,
        "pathStartOffset": 0,
        "pathSide": "left",
        "pathAlign": "baseline",
        "minWidth": 20,
        "splitByGrapheme": false,
        "_isPlaceholder": true,
        "placeholderKey": "Description",
        "excludeFromExport": false
      },
      {
        "type": "textbox",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 480,
        "top": 460,
        "width": 194.85,
        "height": 20.34,
        "fill": "#111827",
        "stroke": null,
        "strokeWidth": 1,
        "strokeDashArray": null,
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 2.2,
        "scaleY": 2.2,
        "angle": 0,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "fontFamily": "Inter",
        "fontWeight": "normal",
        "fontSize": 18,
        "text": "{{Bin Location}}",
        "underline": false,
        "overline": false,
        "linethrough": false,
        "textAlign": "left",
        "fontStyle": "normal",
        "lineHeight": 1.2,
        "textBackgroundColor": "",
        "charSpacing": 0,
        "styles": [],
        "direction": "ltr",
        "path": null,
        "pathStartOffset": 0,
        "pathSide": "left",
        "pathAlign": "baseline",
        "minWidth": 20,
        "splitByGrapheme": false,
        "_isPlaceholder": true,
        "placeholderKey": "Bin Location",
        "excludeFromExport": false
      },
      {
        "type": "textbox",
        "version": "5.3.0",
        "originX": "left",
        "originY": "top",
        "left": 480,
        "top": 520,
        "width": 168.14,
        "height": 20.34,
        "fill": "#111827",
        "stroke": null,
        "strokeWidth": 1,
        "strokeDashArray": null,
        "strokeLineCap": "butt",
        "strokeDashOffset": 0,
        "strokeLineJoin": "miter",
        "strokeUniform": false,
        "strokeMiterLimit": 4,
        "scaleX": 2.2,
        "scaleY": 2.2,
        "angle": 0,
        "flipX": false,
        "flipY": false,
        "opacity": 1,
        "shadow": null,
        "visible": true,
        "backgroundColor": "",
        "fillRule": "nonzero",
        "paintFirst": "fill",
        "globalCompositeOperation": "source-over",
        "skewX": 0,
        "skewY": 0,
        "fontFamily": "Inter",
        "fontWeight": "normal",
        "fontSize": 18,
        "text": "{{Purchase Order}}",
        "underline": false,
        "overline": false,
        "linethrough": false,
        "textAlign": "left",
        "fontStyle": "normal",
        "lineHeight": 1.2,
        "textBackgroundColor": "",
        "charSpacing": 0,
        "styles": [],
        "direction": "ltr",
        "path": null,
        "pathStartOffset": 0,
        "pathSide": "left",
        "pathAlign": "baseline",
        "minWidth": 20,
        "splitByGrapheme": false,
        "_isPlaceholder": true,
        "placeholderKey": "Purchase Order",
        "excludeFromExport": false
      }
    ]
  };

  // Expose default template globally for other pages (e.g., quick print)
  try { window.DEFAULT_TEMPLATE = defaultTemplateData; } catch(_) {}

  // Saved default template helpers
  const SAVED_DEFAULT_KEY = 'qrdesigner.defaultTemplateV1';
  function getSavedDefaultTemplate() {
    try {
      const s = localStorage.getItem(SAVED_DEFAULT_KEY);
      if (!s) return null;
      return JSON.parse(s);
    } catch (e) { debugWarn('Failed to parse saved default template:', e); return null; }
  }
  function saveDefaultTemplate(tpl) {
    try { localStorage.setItem(SAVED_DEFAULT_KEY, JSON.stringify(tpl)); return true; }
    catch (e) { debugWarn('Failed to save default template:', e); return false; }
  }
  function clearSavedDefaultTemplate() { try { localStorage.removeItem(SAVED_DEFAULT_KEY); } catch (_) {} }

  // Function to load default template
  function loadDefaultTemplate() {
    const saved = getSavedDefaultTemplate();
    if (saved) {
      debugLog('Loading saved default template from localStorage');
      loadTemplateFromData(saved);
      return;
    }
    debugLog('Loading default template with embedded data');
    loadTemplateFromData(defaultTemplateData);
  }
  if (tplLoadRunner) {
    tplLoadRunner.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const tpl = JSON.parse(String(r.result));
          loadTemplateFromData(tpl);
          setStatus(`Template loaded (${f.name}).`);
          showPopup(`Template loaded successfully from ${f.name}`, 'success');
        } catch (err) { setStatus('Invalid template file.'); }
      };
      r.readAsText(f);
      e.target.value = '';
    });
  }

  // Settings: default template management
  const defaultTplInput = document.getElementById('defaultTplInput');
  const btnChooseDefaultTemplate = document.getElementById('btnChooseDefaultTemplate');
  const btnUseSavedDefault = document.getElementById('btnUseSavedDefault');
  const btnClearSavedDefault = document.getElementById('btnClearSavedDefault');
  if (defaultTplInput) defaultTplInput.addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const tpl = JSON.parse(String(r.result));
        if (saveDefaultTemplate(tpl)) {
          setStatus('Default template saved and loaded.');
          showPopup('Default template saved and loaded successfully', 'success');
          loadTemplateFromData(tpl);
        } else {
          setStatus('Could not save default template.');
          showPopup('Could not save default template', 'error');
        }
      } catch (err) {
        setStatus('Invalid template file.');
      }
    };
    r.readAsText(f);
    e.target.value = '';
  });
  if (btnChooseDefaultTemplate) btnChooseDefaultTemplate.addEventListener('click', () => {
    defaultTplInput.click();
  });
  if (btnUseSavedDefault) btnUseSavedDefault.addEventListener('click', () => {
    const saved = getSavedDefaultTemplate();
    if (!saved) { setStatus('❌ No saved default template found'); return; }
    loadTemplateFromData(saved);
    setStatus('✅ Loaded saved default template successfully');
  });
  if (btnClearSavedDefault) btnClearSavedDefault.addEventListener('click', () => {
    clearSavedDefaultTemplate();
    setStatus('✅ Saved default template cleared');
  });

  // Ensure default template loads when canvas is ready
  function ensureTemplateLoaded(retries = 30) {
    if (typeof canvas !== 'undefined' && canvas) {
      debugLog('Canvas ready -> loading default template');
      loadDefaultTemplate();
      return;
    }
    if (retries > 0) {
      setTimeout(() => ensureTemplateLoaded(retries - 1), 100);
    } else {
      debugWarn('Canvas not ready; default template not loaded.');
    }
  }
  ensureTemplateLoaded();

  // Runner: no manual per-label generation; uses template rendering only

  function normalizeKey(k) { return String(k || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ''); }
  function resolvePlaceholders(text, row) {
    const normalized = {}; 
    Object.keys(row || {}).forEach(k => { 
      normalized[normalizeKey(k)] = row[k]; 
      // Also add original key for exact matches
      normalized[k] = row[k];
    });
    debugLog('Resolving placeholders for text:', text);
    debugLog('Available row keys:', Object.keys(row || {}));
    const result = String(text || '').replace(/\{\{\s*([a-zA-Z0-9_\-\s]+)\s*\}\}/g, (m, key) => {
      const trimmedKey = key.trim();
      debugLog('Looking for placeholder:', trimmedKey);
      // Try exact match first
      if (row[trimmedKey] != null) {
        debugLog('Found exact match:', row[trimmedKey]);
        return row[trimmedKey];
      }
      // Try lowercase
      if (row[trimmedKey.toLowerCase()] != null) {
        debugLog('Found lowercase match:', row[trimmedKey.toLowerCase()]);
        return row[trimmedKey.toLowerCase()];
      }
      // Try normalized
      const alt = normalized[normalizeKey(trimmedKey)];
      if (alt != null) {
        debugLog('Found normalized match:', alt);
        return alt;
      }
      debugLog('No match found for:', trimmedKey);
      return '';
    });
    debugLog('Final resolved text:', result);
    return result;
  }

  function resolvePlaceholderByKey(placeholderKey, row) {
    if (!placeholderKey) return '';
    const normalized = {}; 
    Object.keys(row || {}).forEach(k => { 
      normalized[normalizeKey(k)] = row[k]; 
      normalized[k] = row[k];
    });
    
    // Try exact match first
    if (row[placeholderKey] != null) return row[placeholderKey];
    // Try lowercase
    if (row[placeholderKey.toLowerCase()] != null) return row[placeholderKey.toLowerCase()];
    // Try normalized
    const alt = normalized[normalizeKey(placeholderKey)];
    return alt != null ? alt : '';
  }

  // Store original template objects to avoid modifying them
  let originalTemplateObjects = null;

  async function renderTemplateFromRow(row) {
    debugLog('Rendering template for row:', row);
    
    // Use stored original template objects if available, otherwise capture them
    let templateJsonObjects;
    if (originalTemplateObjects) {
      templateJsonObjects = originalTemplateObjects;
    } else {
      // Include ALL objects, not just placeholders
      templateJsonObjects = canvas.getObjects()
        .filter(o => !o._isGrid && !o.excludeFromExport) // Exclude grid lines and export-excluded objects
        .map(o => o.toObject(['_isPlaceholder','_isQRPlaceholder','metadata','placeholderKey','qrKey','_isGrid','excludeFromExport']));
      originalTemplateObjects = templateJsonObjects; // Store for future use
    }

    debugLog('Found template objects:', templateJsonObjects.length);
    debugLog('Template objects:', templateJsonObjects.map(o => ({ type: o.type, isPlaceholder: o._isPlaceholder, isQR: o._isQRPlaceholder })));

    canvas.clear();
    canvas.setBackgroundColor((bgColorEl && bgColorEl.value) || '#ffffff', undefined);

    await new Promise((resolve) => {
      fabric.util.enlivenObjects(templateJsonObjects, async (objects) => {
        for (const obj of objects) {
          if (obj.type === 'textbox' && obj._isPlaceholder) {
            debugLog('Processing text placeholder:', obj.text);
            // Use new placeholder system if available, fallback to old system
            if (obj.placeholderKey) {
              const resolvedValue = resolvePlaceholderByKey(obj.placeholderKey, row);
              obj.text = resolvedValue;
              debugLog(`Resolved ${obj.placeholderKey} to:`, resolvedValue);
            } else {
              // Fallback to old {{token}} system
              obj.text = resolvePlaceholders(obj.text || '', row);
            }
            canvas.add(obj);
          } else if (obj._isQRPlaceholder) {
            debugLog('Processing QR placeholder');
            let codeVal = '';
            // Use new placeholder system if available
            if (obj.qrKey) {
              codeVal = resolvePlaceholderByKey(obj.qrKey, row).trim();
              debugLog(`QR key ${obj.qrKey} resolved to:`, codeVal);
            } else {
              // Fallback to old system
              codeVal = (row.code || row.CODE || row['new product number'] || '').trim();
            }
            debugLog('QR code value:', codeVal);
            if (/^[A-Za-z0-9]{10}$/.test(codeVal)) {
              debugLog('Generating QR for:', codeVal);
              const qrImg = await generateQrImage(codeVal, 1024);
              const targetW = obj.width || 200;
              qrImg.scale(targetW / qrImg.width);
              qrImg.left = obj.left; qrImg.top = obj.top;
              qrImg.set('metadata', { type: 'qr', value: codeVal });
              canvas.add(qrImg);
            } else {
              debugLog('QR code validation failed for:', codeVal);
            }
          } else {
            // Add all non-placeholder objects (text, images, shapes, etc.)
            debugLog('Adding static object:', obj.type);
            canvas.add(obj);
          }
        }
        resolve();
      });
    });

    updateBorder();
    canvas.requestRenderAll();
  }

  // Helpers
  function validateStock(code) { return /^[A-Za-z0-9]{10}$/.test(code.trim()); }
  function showError(msg) { setStatus(msg); }

  // QR generation (local via qrcode-generator): returns a fabric.Image
  async function generateQrImage(code, sizePx = 600) {
    return new Promise((resolve, reject) => {
      try {
        const typeNumber = 0; // auto
        const errorCorrection = 'M';
        const qr = window.qrcode(typeNumber, errorCorrection);
        qr.addData(code);
        qr.make();

        const moduleCount = qr.getModuleCount();
        const marginModules = 2; // quiet zone
        const totalModules = moduleCount + marginModules * 2;
        const cellSize = Math.floor(sizePx / totalModules);
        const qrSize = totalModules * cellSize;

        const canvasTmp = document.createElement('canvas');
        canvasTmp.width = qrSize; canvasTmp.height = qrSize;
        const ctx = canvasTmp.getContext('2d');
        // Leave background transparent so it matches canvas background color
        ctx.clearRect(0, 0, qrSize, qrSize);
        ctx.fillStyle = '#000000';

        for (let r = 0; r < moduleCount; r++) {
          for (let c = 0; c < moduleCount; c++) {
            if (qr.isDark(r, c)) {
              ctx.fillRect((c + marginModules) * cellSize, (r + marginModules) * cellSize, cellSize, cellSize);
            }
          }
        }

        const img = new Image();
        img.onload = () => {
          const fImg = new fabric.Image(img, { left: 50, top: 50, objectCaching: false });
          fImg.set({ selectable: true, hasControls: true, cornerStyle: 'circle' });
          resolve(fImg);
        };
        img.src = canvasTmp.toDataURL('image/png');
      } catch (err) { reject(err); }
    });
  }

  // UI actions (single-generate removed in runner)

  // Batch XLSX/CSV handling
  function parseXlsx(buffer) {
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    return jsonData.filter(row => row.some(cell => cell !== '' && cell !== undefined));
  }

  function parseCsv(text){
    // Simple CSV parser with quotes support
    const rows=[]; let row=[]; let field=''; let inQuotes=false; let i=0;
    // strip BOM
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    while(i<text.length){
      const ch=text[i];
      if(inQuotes){
        if(ch==='"'){
          if(text[i+1]==='"'){ field+='"'; i+=2; continue; }
          inQuotes=false; i++; continue;
        }
        field+=ch; i++; continue;
      } else {
        if(ch==='"'){ inQuotes=true; i++; continue; }
        if(ch===','){ row.push(field.trim()); field=''; i++; continue; }
        if(ch==='\n'){ row.push(field.trim()); rows.push(row); row=[]; field=''; i++; continue; }
        if(ch==='\r'){ i++; continue; }
        field+=ch; i++; continue;
      }
    }
    // last field
    row.push(field.trim()); rows.push(row);
    // drop empty trailing rows
    return rows.filter(r=>r.some(c=>c!==''));
  }

  const csvInput = document.getElementById('csvUpload');
  const btnSelectXlsx = document.getElementById('btnSelectXlsx');
  if (btnSelectXlsx && csvInput) {
    btnSelectXlsx.addEventListener('click', () => csvInput.click());
  }
  if (csvInput) csvInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    
    const isXlsx = file.name.toLowerCase().endsWith('.xlsx');
    const reader = new FileReader();
    
    reader.onload = () => {
      let rows;
      if (isXlsx) {
        try {
          rows = parseXlsx(reader.result);
        } catch (err) {
          setStatus('Error reading XLSX file: ' + err.message);
          e.target.value = '';
          updateBatchReady();
          return;
        }
      } else {
        const text = String(reader.result || '');
        rows = parseCsv(text);
      }
      
      if (!rows.length) { 
        setStatus(`${isXlsx ? 'XLSX' : 'CSV'} appears empty.`); 
        e.target.value=''; 
        updateBatchReady(); 
        return; 
      }
      
      const header = rows.shift().map(h => String(h || '').replace(/^\uFEFF/, '').trim());
      const lower = header.map(h => h.toLowerCase());
      csvRows = rows.map(cols => {
        const obj={};
        lower.forEach((h, i)=>{ obj[h] = String(cols[i]||'').trim(); });
        return obj;
      });
      
      debugLog('File Headers:', header);
      debugLog('File Lower Headers:', lower);
      debugLog('First Row:', csvRows[0]);
      setStatus(`${isXlsx ? 'XLSX' : 'CSV'} loaded (${file.name}): ${csvRows.length} rows`);
      showPopup(`${isXlsx ? 'XLSX' : 'CSV'} loaded successfully: ${csvRows.length} rows ready for batch processing`, 'success');
      e.target.value = '';
      updateBatchReady();
    };
    
    if (isXlsx) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  });

  if (batchBtn) batchBtn.addEventListener('click', async () => {
    if (!hasTemplateLoaded) { setStatus('Load a template first.'); return; }
    if (!csvRows.length) { setStatus('Load a CSV first.'); return; }
    const { jsPDF } = window.jspdf;
    const design = canvas.__designSize || { width: canvas.getWidth(), height: canvas.getHeight(), dpi: 300 };
    const pxToMm = (px) => (px / design.dpi) * 25.4;
    const pdfWmm = pxToMm(design.width);
    const pdfHmm = pxToMm(design.height);
    const images = [];
    
    debugLog('Starting batch generation with', csvRows.length, 'rows');
    debugLog('All CSV rows:', csvRows);
    
    // Generate all labels and add to print HTML
    for (let i = 0; i < csvRows.length; i++) {
      const row = csvRows[i];
      debugLog(`\n=== PROCESSING ROW ${i + 1} ===`);
      debugLog('Raw row data:', row);
      const copies = Math.max(1, parseInt(row.Copies || row.copies || row['amount of copies'] || '1', 10) || 1);
      debugLog(`Row ${i + 1} copies calculation:`, {
        'row.Copies': row.Copies,
        'row.copies': row.copies, 
        'row[amount of copies]': row['amount of copies'],
        'final copies': copies
      });
      debugLog(`Processing row ${i + 1}:`, row, `(${copies} copies)`);
      
      for (let c = 0; c < copies; c++) {
        debugLog(`  Generating copy ${c + 1} of ${copies}`);
        await renderTemplateFromRow(row);
        canvas.setZoom(1); 
        canvas.setWidth(design.width); 
        canvas.setHeight(design.height);
        canvas.requestRenderAll();
        const dataUrl = canvas.toDataURL({ format: 'jpeg', quality: 0.78, multiplier: 1 });
        images.push(dataUrl);
        // restore view
        if (sizePresetEl) { setCanvasPreset(sizePresetEl.value); }
        else {
          const d = canvas.__designSize || { width: canvas.getWidth(), height: canvas.getHeight(), dpi: 300 };
          const maxW = Math.min(900, window.innerWidth - 420);
          const maxH = Math.min(700, window.innerHeight - 140);
          const scale = Math.min(maxW / d.width, maxH / d.height);
          canvas.setWidth(Math.floor(d.width * scale));
          canvas.setHeight(Math.floor(d.height * scale));
          canvas.setZoom(scale);
        }
      }
    }
    // Create a single combined PDF with all labels
    debugLog(`Creating combined PDF with ${images.length} labels...`);
    const doc = new jsPDF({ orientation: pdfWmm > pdfHmm ? 'landscape' : 'portrait', unit: 'mm', format: [pdfWmm, pdfHmm], compressPdf: true });
    
    for (let i = 0; i < images.length; i++) {
      if (i > 0) {
        doc.addPage();
      }
      doc.addImage(images[i], 'JPEG', 0, 0, pdfWmm, pdfHmm);
      debugLog(`Added label ${i + 1} of ${images.length} to PDF`);
    }
    
    // Download the combined PDF
    const pdfBlob = doc.output('blob');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(pdfBlob);
    a.download = 'labels_combined.pdf';
    a.click();
    setStatus(`Combined PDF downloaded with ${images.length} labels.`);
    showPopup(`Successfully generated PDF with ${images.length} labels`, 'success');
  });

  // SharePoint placeholders (no network)
  function serializeLabel() {
    const objects = canvas.getObjects();
    return {
      canvas: canvas.__designSize,
      bg: bgColorEl.value,
      items: objects.map(o => o.toObject(['metadata']))
    };
  }
  function populateFromPlaceholder(item) {
    // Minimal demo: fill fields if present and regenerate label
    if (!item) return;
    if (item.code) document.getElementById('stockCode').value = item.code;
    if (item.desc) document.getElementById('prodDesc').value = item.desc;
    if (item.bin) document.getElementById('binLoc').value = item.bin;
    if (item.old) document.getElementById('oldCode').value = item.old;
    if (item.po) document.getElementById('poNumber').value = item.po;
  }
const btnSpLoad = document.getElementById('btnSpLoad');
if (btnSpLoad) btnSpLoad.addEventListener('click', () => {
    // Stub: load a fake item
    const fake = { code: 'A1B2C3D4E5', desc: 'Sample Product', bin: 'A-01', old: 'OLD-123', po: 'PO-123456' };
    populateFromPlaceholder(fake);
    setStatus('Loaded placeholder item. Click Generate Label.');
});
const btnSpSave = document.getElementById('btnSpSave');
if (btnSpSave) btnSpSave.addEventListener('click', () => {
    const snapshot = serializeLabel();
    // For now, just download JSON to simulate save
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'label.json';
    a.click();
    setStatus('Saved placeholder JSON.');
});

const btnAddText = document.getElementById('btnAddText');
if (btnAddText) btnAddText.addEventListener('click', () => {
    const text = new fabric.IText('Double-click to edit', {
      left: canvas.getWidth() / 2 - 100,
      top: canvas.getHeight() / 2 - 20,
      fill: '#111827',
      fontSize: 18 / canvas.getZoom(), // keep visible size on screen
      fontFamily: 'Inter'
});
    canvas.add(text);
    canvas.setActiveObject(text);
  });

  // shape button removed per user preference (auto-border replaces need)

const imgUpload = document.getElementById('imgUpload');
if (imgUpload) imgUpload.addEventListener('change', (e) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (!files.length) return;
    const addImageFromDataUrl = (dataUrl) => {
      // Detect SVG
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/svg')) {
        fabric.loadSVGFromString(atob(dataUrl.split(',')[1]), (objects, options) => {
          const obj = fabric.util.groupSVGElements(objects, options);
          const target = Math.min(canvas.getWidth(), canvas.getHeight()) * 0.5;
          const scale = target / Math.max(obj.width, obj.height);
          obj.scale(scale);
          obj.set({ left: 40, top: 40 });
          canvas.add(obj);
          canvas.setActiveObject(obj);
});
        return;
      }
      fabric.Image.fromURL(String(dataUrl), (img) => {
        const target = Math.min(canvas.getWidth(), canvas.getHeight()) * 0.5;
        const scale = target / Math.max(img.width, img.height);
        img.scale(scale);
        img.set({ left: 40, top: 40 });
        canvas.add(img);
        canvas.setActiveObject(img);
      });
    };
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (evt) => addImageFromDataUrl(String(evt.target.result));
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  });

  // Delete selected
const btnDelete = document.getElementById('btnDelete');
if (btnDelete) btnDelete.addEventListener('click', () => {
    const active = canvas.getActiveObjects();
    if (!active.length) return;
    active.forEach((obj) => canvas.remove(obj));
    canvas.discardActiveObject();
    canvas.requestRenderAll();
});

  // Clear
const btnClear = document.getElementById('btnClear');
if (btnClear) btnClear.addEventListener('click', () => {
    canvas.clear();
    canvas.setBackgroundColor('#ffffff', undefined);
    canvas.requestRenderAll();
});

  // Auto Border feature removed per user request
  let updateBorder = function () {}; // Empty function for compatibility

  // Keyboard helpers
  document.addEventListener('keydown', (e) => {
    const active = canvas.getActiveObject();
    if (!active) return;
    const step = e.shiftKey ? 10 : (e.altKey ? 0.5 : 1);
    switch (e.key) {
      case 'Delete':
      case 'Backspace':
        canvas.remove(active); canvas.requestRenderAll(); break;
      case 'ArrowLeft': active.left -= step; active.dirty = true; canvas.requestRenderAll(); break;
      case 'ArrowRight': active.left += step; active.dirty = true; canvas.requestRenderAll(); break;
      case 'ArrowUp': active.top -= step; active.dirty = true; canvas.requestRenderAll(); break;
      case 'ArrowDown': active.top += step; active.dirty = true; canvas.requestRenderAll(); break;
      default:
    }
  });

  // Ctrl/Cmd + scroll to zoom centered around cursor
  const onWheelZoom = (evt) => {
    if (!(evt.ctrlKey || evt.metaKey)) return;
    evt.preventDefault();
    let zoom = canvas.getZoom();
    const factor = 1.1;
    zoom = evt.deltaY < 0 ? zoom * factor : zoom / factor;
    zoom = Math.min(5, Math.max(0.1, zoom));
    const rect = canvas.upperCanvasEl.getBoundingClientRect();
    const point = new fabric.Point(evt.clientX - rect.left, evt.clientY - rect.top);
    canvas.zoomToPoint(point, zoom);
    canvas.requestRenderAll();
  };
  if (canvas && canvas.upperCanvasEl) {
    canvas.upperCanvasEl.addEventListener('wheel', onWheelZoom, { passive: false });
  }

  // Fabric wheel handler (more reliable across browsers)
  if (canvas && typeof canvas.on === 'function') {
    canvas.on('mouse:wheel', (opt) => {
      const evt = opt.e || opt;
      if (!(evt.ctrlKey || evt.metaKey)) return;
      let zoom = canvas.getZoom();
      const factor = 1.1;
      zoom = evt.deltaY < 0 ? zoom * factor : zoom / factor;
      zoom = Math.min(5, Math.max(0.1, zoom));
      const ptr = opt.pointer || canvas.getPointer(evt);
      const point = new fabric.Point(ptr.x, ptr.y);
      canvas.zoomToPoint(point, zoom);
      evt.preventDefault();
      evt.stopPropagation();
      canvas.requestRenderAll();
    });
  }

  // Export to PDF
  const btnExport = document.getElementById('btnExportPDF');
  if (btnExport) btnExport.addEventListener('click', async () => {
    const design = canvas.__designSize || { width: canvas.getWidth(), height: canvas.getHeight(), dpi: 300 };
    const { jsPDF } = window.jspdf;

    // Export at full design size as JPEG (smaller PDF)
    const prevZoom = canvas.getZoom();
    const prevWidth = canvas.getWidth();
    const prevHeight = canvas.getHeight();

    canvas.setZoom(1);
    canvas.setWidth(design.width);
    canvas.setHeight(design.height);
    canvas.requestRenderAll();

    const dataUrl = canvas.toDataURL({ format: 'jpeg', quality: 0.78, multiplier: 1 });

    // Restore view
    setCanvasPreset(sizePresetEl.value);
    canvas.setZoom(prevZoom);
    canvas.setWidth(prevWidth);
    canvas.setHeight(prevHeight);
    canvas.requestRenderAll();

    // Convert pixels to mm at the design DPI
    const pxToMm = (px) => (px / design.dpi) * 25.4;
    const pdfWmm = pxToMm(design.width);
    const pdfHmm = pxToMm(design.height);

    // Create custom-sized compressed PDF
    const doc = new jsPDF({ orientation: pdfWmm > pdfHmm ? 'landscape' : 'portrait', unit: 'mm', format: [pdfWmm, pdfHmm], compressPdf: true });
    doc.addImage(dataUrl, 'JPEG', 0, 0, pdfWmm, pdfHmm);
    doc.save('label.pdf');
    setStatus('Exported PDF.');
    // Auto-reset canvas to default template after export
    setTimeout(() => { try { loadDefaultTemplate(); } catch (_) {} }, 150);
  });

  // Direct print at true size (mm) with zero margins
  const btnPrint = document.getElementById('btnPrintDirect');
  if (btnPrint) btnPrint.addEventListener('click', async () => {
    const design = canvas.__designSize || { width: canvas.getWidth(), height: canvas.getHeight(), dpi: 300 };

    // Render at full design size
    const prevZoom = canvas.getZoom();
    const prevWidth = canvas.getWidth();
    const prevHeight = canvas.getHeight();
    canvas.setZoom(1);
    canvas.setWidth(design.width);
    canvas.setHeight(design.height);
    canvas.requestRenderAll();
    const dataUrl = canvas.toDataURL({ format: 'png', multiplier: 1 });

    // Restore
    setCanvasPreset(sizePresetEl.value);
    canvas.setZoom(prevZoom);
    canvas.setWidth(prevWidth);
    canvas.setHeight(prevHeight);
    canvas.requestRenderAll();

    const pxToMm = (px) => (px / design.dpi) * 25.4;
    const wmm = pxToMm(design.width);
    const hmm = pxToMm(design.height);

    const printHtml = `<!doctype html>
<html><head><meta charset="utf-8">
<style>
  @page { size: ${wmm}mm ${hmm}mm; margin: 0; }
  html, body { height: 100%; }
  body { margin: 0; display: flex; align-items: center; justify-content: center; }
  img { width: ${wmm}mm; height: ${hmm}mm; display: block; }
</style>
</head>
<body>
  <img src="${dataUrl}" />
  <script>window.onload = () => { window.print(); setTimeout(() => window.close(), 300); };</script>
</body></html>`;

    const win = window.open('', '_blank');
    if (!win) { setStatus('Popup blocked – allow popups to print.'); return; }
    win.document.open();
    win.document.write(printHtml);
    win.document.close();
    // Auto-reset canvas to default template after print action
    setTimeout(() => { try { loadDefaultTemplate(); } catch (_) {} }, 150);
  });

  // Product Details block
  const btnAddDetails = document.getElementById('btnAddDetails');
  if (btnAddDetails) btnAddDetails.addEventListener('click', () => {
    const desc = (document.getElementById('prodDesc').value || '').trim();
    const bin = (document.getElementById('binLoc').value || '').trim();
    const oldCode = (document.getElementById('oldCode').value || '').trim();
    const po = (document.getElementById('poNumber').value || '').trim();
    const parts = [];
    if (desc) parts.push(desc);
    if (bin) parts.push(`Bin: ${bin}`);
    if (oldCode) parts.push(`Old: ${oldCode}`);
    if (po) parts.push(`PO: ${po}`);
    if (!parts.length) { setStatus('Enter details to add.'); return; }

    // Place under most recent QR if present, else top-left
    const objects = canvas.getObjects();
    const lastQr = [...objects].reverse().find(o => o.metadata && o.metadata.type === 'qr');
    let left = 20, top = 20;
    if (lastQr) {
      left = lastQr.left;
      top = lastQr.top + lastQr.getScaledHeight() + 28;
    }
    const width = Math.min(canvas.getWidth() * 0.8, 320);
    const textbox = new fabric.Textbox(parts.join('\n'), {
      left, top, width,
      fontFamily: 'Inter', fill: '#111827',
      fontSize: 14 / canvas.getZoom(),
      splitByGrapheme: true,
      lineHeight: 1.25
    });
    // if aligned under QR, center it
    if (lastQr) { textbox.left = lastQr.left + (lastQr.getScaledWidth() - textbox.width) / 2; }
    canvas.add(textbox);
    canvas.setActiveObject(textbox);
    canvas.requestRenderAll();
    setStatus('Details added.');
  });
})();


