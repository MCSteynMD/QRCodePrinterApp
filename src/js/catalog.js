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

  const CATALOG_KEY = 'qrdesigner.catalogV1';
  function loadCatalog(){ try{ const s=localStorage.getItem(CATALOG_KEY); return s? JSON.parse(s): []; }catch(_){ return []; } }
  function saveCatalog(arr){ try{ localStorage.setItem(CATALOG_KEY, JSON.stringify(arr)); }catch(_){} }
  function normalizeCode(s){ return String(s||'').trim().toUpperCase(); }

  let catalog = loadCatalog();

  function renderCatalog(){ const tbody=document.getElementById('catalogTable'); if(!tbody) return; tbody.innerHTML=''; catalog.forEach((it,idx)=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td style="padding:6px 8px;">${it.code}</td><td style="padding:6px 8px;">${it.name}</td><td style=\"padding:6px 8px;\">${it.oldCode||''}</td><td style=\"text-align:right; padding:6px 8px;\"><button data-i=\"${idx}\" class=\"danger\">Del</button></td>`; tbody.appendChild(tr); }); tbody.querySelectorAll('button.danger').forEach(btn=>btn.addEventListener('click',(e)=>{ const i=Number(e.currentTarget.getAttribute('data-i')); catalog.splice(i,1); saveCatalog(catalog); renderCatalog(); setStatus('Deleted item.'); })); }
  renderCatalog();

  // Force uppercase on text inputs
  function forceUppercase(e) {
    const input = e.target;
    const cursorPos = input.selectionStart;
    input.value = input.value.toUpperCase();
    input.setSelectionRange(cursorPos, cursorPos);
  }
  
  // Apply uppercase to code, name, and old code inputs
  const catCode = document.getElementById('catCode');
  const catName = document.getElementById('catName');
  const catOldCode = document.getElementById('catOldCode');
  if (catCode) catCode.addEventListener('input', forceUppercase);
  if (catName) catName.addEventListener('input', forceUppercase);
  if (catOldCode) catOldCode.addEventListener('input', forceUppercase);

  const btnAddItem = document.getElementById('btnAddItem');
  if (btnAddItem) btnAddItem.addEventListener('click', ()=>{
    const code = normalizeCode(catCode.value);
    const name = String(document.getElementById('catName').value||'').trim();
    const oldCode = normalizeCode((catOldCode||{}).value);
    if (!code || !name) { setStatus('Enter code and name.'); return; }
    const i = catalog.findIndex(x=> normalizeCode(x.code)===code);
    if (i>=0) { catalog[i].name = name; catalog[i].oldCode = oldCode||''; } else catalog.push({ code, name, oldCode: oldCode||'' });
    saveCatalog(catalog); renderCatalog(); setStatus('Item saved.');
    showPopup('Item saved successfully to catalog', 'success');
  });

  const btnClearAll = document.getElementById('btnClearAll');
  if (btnClearAll) btnClearAll.addEventListener('click', ()=>{ if (!confirm('Clear entire catalog?')) return; catalog=[]; saveCatalog(catalog); renderCatalog(); });

  function toRowsFromCsv(text){
    const clean = String(text||'').replace(/\ufeff/g,'');
    const delim = (clean.match(/;/g)||[]).length > (clean.match(/,/g)||[]).length ? ';' : ',';
    const lines = clean.replace(/\r/g,'').split('\n').filter(l=>l.trim().length);
    return lines.map(line=>{ const cells=[]; let cur=''; let q=false; for(let i=0;i<line.length;i++){ const ch=line[i]; if (ch==='"'){ if(q&& line[i+1]==='"'){ cur+='"'; i++; } else { q=!q; } } else if (ch===delim && !q){ cells.push(cur.trim()); cur=''; } else { cur+=ch; } } cells.push(cur.trim()); return cells; });
  }
  function importRows(rows){
    if(!rows||!rows.length) return 0;
    const norm=(s)=> String(s||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'');
    const header = rows[0].map(norm);
    const codeKeys=['code','productcode','productnumber','productno','sku','stockcode','itemcode','partnumber','partno'];
    const nameKeys=['name','productname','description','desc','itemname','item','productdescription'];
    const oldKeys=['oldcode','previouscode','prevcode','legacycode','alternatecode','altcode','oldproductnumber','oldproductno'];
    let start=0; let codeIdx=-1, nameIdx=-1, oldIdx=-1;
    if (header.length){
      codeIdx = header.findIndex(h=> codeKeys.some(k=> h.includes(k)));
      nameIdx = header.findIndex(h=> nameKeys.some(k=> h.includes(k)));
      oldIdx = header.findIndex(h=> oldKeys.some(k=> h.includes(k)));
      start=1;
    } else if (rows[0].length>=2){ codeIdx=0; nameIdx=1; start=0; }
    if (codeIdx<0 || nameIdx<0) return 0;
    let added=0;
    for(let r=start; r<rows.length; r++){
      const c=normalizeCode(rows[r][codeIdx]);
      const n=String(rows[r][nameIdx]||'').trim();
      const oc= oldIdx>=0 ? normalizeCode(rows[r][oldIdx]) : '';
      if(!c||!n) continue;
      const i=catalog.findIndex(x=> normalizeCode(x.code)===c);
      if(i>=0) { catalog[i].name=n; if (oc) catalog[i].oldCode=oc; }
      else { catalog.push({code:c, name:n, oldCode: oc||''}); added++; }
    }
    saveCatalog(catalog); renderCatalog(); return added;
  }

  const catFile = document.getElementById('catFile');
  const btnImportFile = document.getElementById('btnImportFile');
  if (btnImportFile && catFile) {
    btnImportFile.addEventListener('click', () => catFile.click());
  }
  if (catFile) catFile.addEventListener('change', (e)=>{
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const lower = f.name.toLowerCase(); const isExcel = lower.endsWith('.xlsx') || lower.endsWith('.xls') || f.type.includes('sheet') || f.type.includes('excel');
    const reader = new FileReader();
    reader.onload = ()=>{
      try{ let rows; if(isExcel){ const data=reader.result; const wb = XLSX.read(data, { type: (data instanceof ArrayBuffer)? 'array':'binary' }); const ws = wb.Sheets[wb.SheetNames[0]]; rows = XLSX.utils.sheet_to_json(ws, { header:1 }); } else { rows = toRowsFromCsv(String(reader.result||'')); }
      const added = importRows(rows||[]); 
      if (added===0) { 
        setStatus('No rows imported. Ensure columns Code and Name exist.'); 
        showPopup('No rows imported. Check file format.', 'error');
      } else { 
        setStatus(`Imported ${added} items from ${f.name}`); 
        showPopup(`Successfully imported ${added} items from ${f.name}`, 'success');
      }
      } catch(err){ setStatus('❌ Import failed.'); }
      e.target.value='';
    };
    if (isExcel) { if (reader.readAsArrayBuffer) reader.readAsArrayBuffer(f); else reader.readAsBinaryString(f); } else { reader.readAsText(f); }
  });
})();


