/* globals fabric, jspdf */
(function(){
  const statusEl = document.getElementById('status');
  function setStatus(msg){ if(!statusEl) return; statusEl.textContent = msg||''; statusEl.classList.toggle('show', !!msg); }

  // Popup notification system
  function showPopup(message, type = 'success', duration = 3000) {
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

  const canvas = new fabric.Canvas('c', { backgroundColor:'#ffffff', preserveObjectStacking:true, selection:true });

  // Simple rulers (visual only)
  const DPR = window.devicePixelRatio||1; const hR=document.getElementById('hRuler'); const vR=document.getElementById('vRuler');
  function drawR(){ [hR,vR].forEach((el)=>{ const ctx=el.getContext('2d'); const w=el.clientWidth; const h=el.clientHeight; el.width=w*DPR; el.height=h*DPR; ctx.setTransform(DPR,0,0,DPR,0,0); ctx.clearRect(0,0,w,h); ctx.fillStyle='#0b1220'; ctx.fillRect(0,0,w,h); }); }
  drawR(); window.addEventListener('resize', drawR);

  // Zoom with Ctrl/Cmd + wheel
  canvas.on('mouse:wheel', (opt)=>{
    const e = opt.e||opt; if (!(e.ctrlKey||e.metaKey)) return;
    let z = canvas.getZoom(); const f=1.1; z = e.deltaY<0? z*f : z/f; z = Math.min(5, Math.max(0.1, z));
    const ptr = opt.pointer || canvas.getPointer(e); const p = new fabric.Point(ptr.x, ptr.y);
    canvas.zoomToPoint(p, z); e.preventDefault(); e.stopPropagation(); canvas.requestRenderAll();
  });

  // Size presets minimal
  function mmToPx(mm,dpi=300){ return Math.round((mm/25.4)*dpi); }
  function fitDesign(design){
    const wPx = design.width, hPx = design.height; const designDpi = design.dpi||300;
    canvas.__designSize = { width:wPx, height:hPx, dpi:designDpi };
    const maxW = Math.min(900, window.innerWidth-420); const maxH = Math.min(700, window.innerHeight-140);
    const scale = Math.min(maxW/wPx, maxH/hPx); canvas.setWidth(Math.floor(wPx*scale)); canvas.setHeight(Math.floor(hPx*scale)); canvas.setZoom(scale);
  }

  // Saved default template support (shared with runner)
  const SAVED_DEFAULT_KEY = 'qrdesigner.defaultTemplateV1';
  function getSavedDefaultTemplate(){ try{ const s=localStorage.getItem(SAVED_DEFAULT_KEY); return s? JSON.parse(s): null; }catch(_){ return null; } }

  async function fetchDefaultTemplate(){ try{ const r=await fetch('../templates/default_template.json?v='+(Date.now())); if(!r.ok) throw new Error('404'); return await r.json(); }catch(_){ return null; } }

  const fallbackTemplate = (typeof window!=='undefined' && window.DEFAULT_TEMPLATE) || { design:{ width:886, height:591, dpi:300 }, bg:'#ffffff', objects:[] };
  async function loadTemplate(){
    debugLog('[Quick] Loading template...');
    const saved = getSavedDefaultTemplate();
    const tpl = saved || await fetchDefaultTemplate() || fallbackTemplate;
    try{
      if (tpl.design) fitDesign(tpl.design); else fitDesign(fallbackTemplate.design);
      canvas.clear();
      const bg = tpl.bg || fallbackTemplate.bg; canvas.setBackgroundColor(bg, undefined);
      await new Promise((resolve)=>{ fabric.util.enlivenObjects(tpl.objects||[], (objs)=>{ objs.forEach(o=> canvas.add(o)); resolve(); }); });
      canvas.requestRenderAll();
    } catch(err){ debugWarn('[Quick] Template load error', err); setStatus('Template load error.'); }
  }

  // Catalog storage
  const CATALOG_KEY = 'qrdesigner.catalogV1';
  function loadCatalog(){ try{ const s=localStorage.getItem(CATALOG_KEY); return s? JSON.parse(s): []; }catch(_){ return []; } }
  function saveCatalog(arr){ try{ localStorage.setItem(CATALOG_KEY, JSON.stringify(arr)); }catch(_){} }
  function renderCatalog(){ const tbody=document.getElementById('catalogTable'); if(!tbody) return; tbody.innerHTML=''; catalog.forEach((it,idx)=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td style="padding:6px 8px;">${it.code}</td><td style="padding:6px 8px;">${it.name}</td><td style="text-align:right; padding:6px 8px;"><button data-i="${idx}" class="danger">Del</button></td>`; tbody.appendChild(tr); }); tbody.querySelectorAll('button.danger').forEach(btn=>btn.addEventListener('click',(e)=>{ const i=Number(e.currentTarget.getAttribute('data-i')); catalog.splice(i,1); saveCatalog(catalog); renderCatalog(); syncLookup(); })); }

  function normalizeCode(s){ return String(s||'').trim().toUpperCase(); }
  function findNameByCode(code){ const c=normalizeCode(code); const it = catalog.find(x=> normalizeCode(x.code)===c); return it? it.name: ''; }
  function findOldByCode(code){ const c=normalizeCode(code); const it = catalog.find(x=> normalizeCode(x.code)===c); return it? (it.oldCode||'') : ''; }

  let catalog = loadCatalog();
  // Render catalog table only if present on this page
  renderCatalog();

  // Lookup UI
  const qpCode = document.getElementById('qpCode');
  const qpName = document.getElementById('qpName');
  const qpOld = document.getElementById('qpOldCode');
  const qpBin = document.getElementById('qpBin');
  const qpPO = document.getElementById('qpPO');
  const qpCopies = document.getElementById('qpCopies');
  const btnQuickPrint = document.getElementById('btnQuickPrint');
  
  // Function to lock/unlock all inputs based on catalog status
  function updateInputStates() {
    const hasCatalog = catalog && catalog.length > 0;
    const inputs = [qpCode, qpName, qpOld, qpBin, qpPO, qpCopies, btnQuickPrint];
    
    inputs.forEach(input => {
      if (input) {
        input.disabled = !hasCatalog;
        if (hasCatalog) {
          input.style.opacity = '1';
          input.style.cursor = 'text';
        } else {
          input.style.opacity = '0.5';
          input.style.cursor = 'not-allowed';
        }
      }
    });
    
    if (hasCatalog) {
      setStatus(`Ready - ${catalog.length} items in catalog`);
    } else {
      setStatus('Please load a catalog first to enable inputs');
    }
  }
  
  function syncLookup(){ const n=findNameByCode(qpCode.value); const o=findOldByCode(qpCode.value); qpName.value = n || ''; if (qpOld) qpOld.value = o || ''; }
  
  // Force uppercase on all text inputs
  function forceUppercase(e) {
    const input = e.target;
    const cursorPos = input.selectionStart;
    input.value = input.value.toUpperCase();
    input.setSelectionRange(cursorPos, cursorPos);
  }
  
  qpCode.addEventListener('input', (e) => { forceUppercase(e); syncLookup(); });
  qpCode.addEventListener('change', syncLookup);
  qpCode.addEventListener('blur', syncLookup);
  
  // Apply uppercase to other text inputs
  [qpName, qpOld, qpBin, qpPO].forEach(input => {
    if (input) {
      input.addEventListener('input', forceUppercase);
    }
  });
  
  // Initialize input states
  updateInputStates();

  // Manage catalog
  const btnAddItem = document.getElementById('btnAddItem');
  const catCode = document.getElementById('catCode');
  const catName = document.getElementById('catName');
  const catOldCode = document.getElementById('catOldCode');
  
  // Apply uppercase to catalog inputs
  [catCode, catOldCode].forEach(input => {
    if (input) {
      input.addEventListener('input', forceUppercase);
    }
  });
  
  if (btnAddItem) btnAddItem.addEventListener('click', ()=>{
    const c = normalizeCode(catCode.value);
    const n = String(catName.value||'').trim();
    if (!c || !n) { setStatus('Enter code and name.'); return; }
    const i = catalog.findIndex(x=> normalizeCode(x.code)===c);
    if (i>=0) catalog[i].name = n; else catalog.push({code:c, name:n});
    saveCatalog(catalog); renderCatalog(); setStatus('Item saved.'); syncLookup(); updateInputStates();
    showPopup('Item saved successfully to catalog', 'success');
  });
  const btnClearAll = document.getElementById('btnClearAll');
  if (btnClearAll) btnClearAll.addEventListener('click', ()=>{ if (!confirm('Clear entire catalog?')) return; catalog=[]; saveCatalog(catalog); renderCatalog(); syncLookup(); setStatus('Catalog cleared.'); updateInputStates(); });

  // Import XLSX/CSV
  function toRowsFromCsv(text){
    const clean = String(text||'').replace(/\ufeff/g,'');
    const delim = (clean.match(/;/g)||[]).length > (clean.match(/,/g)||[]).length ? ';' : ',';
    const lines = clean.replace(/\r/g,'').split('\n').filter(l=>l.trim().length);
    return lines.map(line=>{
      // simple CSV split with quotes handling
      const cells=[]; let cur=''; let q=false; for(let i=0;i<line.length;i++){ const ch=line[i];
        if (ch==='"') { if (q && line[i+1]==='"'){ cur+='"'; i++; } else { q=!q; } }
        else if (ch===delim && !q){ cells.push(cur.trim()); cur=''; }
        else { cur+=ch; }
      } cells.push(cur.trim()); return cells;
    });
  }

  function importRows(rows){
    if (!rows || !rows.length) return 0;
    // detect headers
    const normalizeHeader = (s)=> String(s||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'');
    const header = rows[0].map(normalizeHeader);
    let start = 0; let codeIdx = -1; let nameIdx = -1;
    const codeKeys = ['code','productcode','productnumber','productno','sku','stockcode','itemcode','partnumber','partno'];
    const nameKeys = ['name','productname','description','desc','itemname','item','productdescription'];
    if (header.length){
      codeIdx = header.findIndex(h=> codeKeys.some(k=> h.includes(k)));
      nameIdx = header.findIndex(h=> nameKeys.some(k=> h.includes(k)));
      start = 1;
    } else if (rows[0].length >= 2) {
      codeIdx = 0; nameIdx = 1; start = 0;
    }
    if (codeIdx < 0 || nameIdx < 0) return 0;
    let added = 0;
    for (let r=start; r<rows.length; r++){
      const code = normalizeCode(rows[r][codeIdx]);
      const name = String(rows[r][nameIdx]||'').trim();
      if (!code || !name) continue;
      const i = catalog.findIndex(x=> normalizeCode(x.code)===code);
      if (i>=0) catalog[i].name = name; else { catalog.push({ code, name }); added++; }
    }
    saveCatalog(catalog); renderCatalog(); syncLookup();
    return added;
  }

  const catFile = document.getElementById('catFile');
  if (catFile) catFile.addEventListener('change', (e)=>{
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const lower = f.name.toLowerCase();
    const isExcel = lower.endsWith('.xlsx') || lower.endsWith('.xls') || f.type.includes('sheet') || f.type.includes('excel');
    const reader = new FileReader();
    reader.onload = () => {
      try{
        let rows;
        if (isExcel){
          const data = reader.result;
          const wb = XLSX.read(data, { type: (data instanceof ArrayBuffer)? 'array' : 'binary' });
          const sheet = wb.SheetNames[0];
          const ws = wb.Sheets[sheet];
          rows = XLSX.utils.sheet_to_json(ws, { header:1 });
        } else {
          rows = toRowsFromCsv(String(reader.result||''));
        }
        const added = importRows(rows||[]);
        if (added === 0) {
          setStatus('No rows imported. Ensure columns Code and Name (or Description) exist.');
          showPopup('No rows imported. Check file format.', 'error');
        } else {
          setStatus(`Imported ${added} new item(s) from ${file.name}`);
          showPopup(`Successfully imported ${added} items from ${file.name}`, 'success');
        }
        updateInputStates();
      }catch(err){ setStatus('Import failed.'); }
      e.target.value='';
    };
    if (isExcel) {
      if (reader.readAsArrayBuffer) reader.readAsArrayBuffer(f); else reader.readAsBinaryString(f);
    } else {
      reader.readAsText(f);
    }
  });

  // QR generator (local)
  async function generateQrImage(code, sizePx = 600) {
    return new Promise((resolve, reject) => {
      try {
        const typeNumber = 0; const errorCorrection = 'M';
        const qr = window.qrcode(typeNumber, errorCorrection); qr.addData(code); qr.make();
        const modules = qr.getModuleCount(); const margin = 2; const total = modules + margin*2; const cell = Math.floor(sizePx/total); const dim = total*cell;
        const cnv = document.createElement('canvas'); cnv.width=dim; cnv.height=dim; const ctx=cnv.getContext('2d'); ctx.clearRect(0,0,dim,dim); ctx.fillStyle='#000';
        for (let r=0;r<modules;r++){ for(let c=0;c<modules;c++){ if (qr.isDark(r,c)) ctx.fillRect((c+margin)*cell,(r+margin)*cell,cell,cell); } }
        const img = new Image(); img.onload = ()=> resolve(new fabric.Image(img)); img.src = cnv.toDataURL('image/png');
      } catch(err){ reject(err); }
    });
  }

  // Print current canvas at true size
  async function printCanvas(){
    const design = canvas.__designSize || { width: canvas.getWidth(), height: canvas.getHeight(), dpi: 300 };
    const prevZoom = canvas.getZoom(); const prevW = canvas.getWidth(); const prevH = canvas.getHeight();
    canvas.setZoom(1); canvas.setWidth(design.width); canvas.setHeight(design.height); canvas.requestRenderAll();
    const dataUrl = canvas.toDataURL({ format:'jpeg', quality:0.78, multiplier:1 });
    // Restore
    const maxW = Math.min(900, window.innerWidth-420); const maxH = Math.min(700, window.innerHeight-140); const scale = Math.min(maxW/design.width, maxH/design.height);
    canvas.setZoom(scale); canvas.setWidth(Math.floor(design.width*scale)); canvas.setHeight(Math.floor(design.height*scale)); canvas.requestRenderAll();
    const pxToMm = (px)=> (px / design.dpi) * 25.4; const wmm=pxToMm(design.width), hmm=pxToMm(design.height);
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:${wmm}mm ${hmm}mm;margin:0;}html,body{height:100%;}body{margin:0;display:flex;align-items:center;justify-content:center;}img{width:${wmm}mm;height:${hmm}mm;display:block;}</style></head><body><img src="${dataUrl}" /><script>window.onload=()=>{window.print(); setTimeout(()=>window.close(),300);};<\/script></body></html>`;
    const win = window.open('', '_blank'); if (!win) { setStatus('Popup blocked – allow popups to print.'); return; }
    win.document.open(); win.document.write(html); win.document.close();
  }

  // Quick Print
  document.getElementById('btnQuickPrint').addEventListener('click', async () => {
    const code = normalizeCode(qpCode.value); const name = qpName.value || '';
    const bin = String((document.getElementById('qpBin')||{}).value||'').trim();
    const po = String((document.getElementById('qpPO')||{}).value||'').trim();
    const copies = Math.max(1, parseInt(String((document.getElementById('qpCopies')||{}).value||'1'), 10) || 1);
    if (!code) { setStatus('Enter product code.'); return; }
    if (!bin) { setStatus('Enter Bin Location.'); return; }
    if (!po) { setStatus('Enter Purchase Order.'); return; }
    // reload original template
    await loadTemplate();
    // Update placeholders
    const objects = canvas.getObjects();
    for (const o of objects) {
      if (o.type === 'textbox' && (o._isPlaceholder || o.placeholderKey)) {
        const key = (o.placeholderKey || '').toLowerCase();
        // default: never leave placeholder text
        o.set('text', '');
        if (key === 'description') o.set('text', name);
        if (key === 'new product number' || key === 'product number') o.set('text', code);
        if (key === 'old product number' || key === 'oldproductnumber' || key === 'old code' || key === 'oldcode' || key === 'previous code' || key==='prev code') {
          o.set('text', (document.getElementById('qpOldCode')||{}).value||'');
        }
        if (key === 'bin location' || key === 'binlocation') o.set('text', bin);
        if (key === 'purchase order' || key === 'purchaseorder' || key==='po') o.set('text', po);
      }
    }
    // Handle QR placeholders: generate from code
    for (const o of [...objects]) {
      if (o._isQRPlaceholder) {
        const qrImg = await generateQrImage(code, 1024);
        const targetW = o.width || 200; qrImg.scale(targetW / qrImg.width);
        qrImg.left = o.left; qrImg.top = o.top; qrImg.set('metadata', { type: 'qr', value: code });
        canvas.remove(o); canvas.add(qrImg);
      }
    }
    canvas.requestRenderAll();

    if (copies <= 1) {
      await printCanvas();
      setTimeout(()=>{ loadTemplate(); }, 200);
      return;
    }

    // Multiple copies combined into a single PDF
    const design = canvas.__designSize || { width: canvas.getWidth(), height: canvas.getHeight(), dpi: 300 };
    const prevZoom = canvas.getZoom(); const prevW = canvas.getWidth(); const prevH = canvas.getHeight();
    canvas.setZoom(1); canvas.setWidth(design.width); canvas.setHeight(design.height); canvas.requestRenderAll();
    const dataUrl = canvas.toDataURL({ format:'png', multiplier:1 });
    // Restore view
    const maxW = Math.min(900, window.innerWidth-420); const maxH = Math.min(700, window.innerHeight-140); const scale = Math.min(maxW/design.width, maxH/design.height);
    canvas.setZoom(scale); canvas.setWidth(Math.floor(design.width*scale)); canvas.setHeight(Math.floor(design.height*scale)); canvas.requestRenderAll();

    const { jsPDF } = window.jspdf;
    const pxToMm = (px)=> (px / design.dpi) * 25.4; const wmm=pxToMm(design.width), hmm=pxToMm(design.height);
    const doc = new jsPDF({ orientation: wmm>hmm ? 'landscape':'portrait', unit:'mm', format:[wmm, hmm], compressPdf: true });
    for (let i=0; i<copies; i++) { if (i>0) doc.addPage(); doc.addImage(dataUrl, 'JPEG', 0, 0, wmm, hmm); }
    const pdfBlob = doc.output('blob');
    const a = document.createElement('a'); a.href = URL.createObjectURL(pdfBlob); a.download = 'labels_combined.pdf'; a.click();
    setStatus(`Generated ${copies} pages in a single PDF.`);
    showPopup(`Successfully generated PDF with ${copies} copies`, 'success');
    setTimeout(()=>{ loadTemplate(); }, 200);
  });

  // Navigation handled via anchor links in the UI

  // Initial
  // Ensure canvas is ready before loading
  (async ()=>{
    let retries=30; while (!canvas && retries-->0) await new Promise(r=>setTimeout(r,100));
    await loadTemplate();
  })();
})();


