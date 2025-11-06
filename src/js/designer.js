/* globals fabric */
(function(){
  // Password encryption system
  const SALT = 'QRDesigner2024!@#';
  const ENCRYPTED_PASS = '955312efdfce947981e80bcb7efddbc73799eada61933aa27be691519ba761fc'; 
  
  // Simple SHA-256 implementation for password hashing
  async function sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  
  // Verify password
  async function verifyPassword(inputPassword) {
    const hashedInput = await sha256(inputPassword + SALT);
    return hashedInput === ENCRYPTED_PASS;
  }
  
  const gate = document.getElementById('gate');
  const app = document.getElementById('app');
  const gatePass = document.getElementById('gatePass');
  const gateBtn = document.getElementById('gateBtn');
  
  async function checkPassword() {
    const inputPassword = gatePass.value;
    if (await verifyPassword(inputPassword)) {
      gate.style.display = 'none'; 
      app.style.display = 'flex'; 
      init();
    } else { 
      alert('Incorrect password'); 
      gatePass.value = ''; // Clear password on wrong attempt
    }
  }
  
  gateBtn.addEventListener('click', checkPassword);
  gatePass.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      checkPassword();
    }
  });

  function init(){
    const statusEl = document.getElementById('status');
    function setStatus(msg){ statusEl.textContent = msg||''; }

    const canvas = new fabric.Canvas('c', { backgroundColor:'#ffffff', preserveObjectStacking:true, selection:true });
    window._designerCanvas = canvas;

    // Add grid to canvas
    function drawGrid() {
      const gridSize = 20; // 20px grid
      const canvasWidth = canvas.getWidth();
      const canvasHeight = canvas.getHeight();
      
      // Clear existing grid
      const existingGrid = canvas.getObjects().filter(obj => obj._isGrid);
      existingGrid.forEach(obj => canvas.remove(obj));
      
      // Draw vertical lines
      for (let x = 0; x <= canvasWidth; x += gridSize) {
        const line = new fabric.Line([x, 0, x, canvasHeight], {
          stroke: '#e5e7eb',
          strokeWidth: 0.5,
          selectable: false,
          evented: false,
          _isGrid: true,
          excludeFromExport: true // Mark grid for exclusion
        });
        canvas.add(line);
        line.moveTo(0); // Move to back
      }
      
      // Draw horizontal lines
      for (let y = 0; y <= canvasHeight; y += gridSize) {
        const line = new fabric.Line([0, y, canvasWidth, y], {
          stroke: '#e5e7eb',
          strokeWidth: 0.5,
          selectable: false,
          evented: false,
          _isGrid: true,
          excludeFromExport: true // Mark grid for exclusion
        });
        canvas.add(line);
        line.moveTo(0); // Move to back
      }
      
      canvas.requestRenderAll();
    }

    // Enable grid snapping
    canvas.on('object:moving', function(e) {
      const gridSize = 20;
      const obj = e.target;
      obj.set({
        left: Math.round(obj.left / gridSize) * gridSize,
        top: Math.round(obj.top / gridSize) * gridSize
      });
    });

    // Redraw grid when canvas size changes
    canvas.on('after:render', drawGrid);

    // Rulers minimal
    const DPR = window.devicePixelRatio||1; const hR=document.getElementById('hRuler'); const vR=document.getElementById('vRuler');
    function drawR(){ [hR,vR].forEach((el)=>{ const ctx=el.getContext('2d'); const w=el.clientWidth; const h=el.clientHeight; el.width=w*DPR; el.height=h*DPR; ctx.scale(DPR,DPR); ctx.clearRect(0,0,w,h); ctx.fillStyle='#0b1220'; ctx.fillRect(0,0,w,h); }); }
    drawR(); window.addEventListener('resize', drawR);

    const sizePresetEl=document.getElementById('sizePreset');
    const customSizeRow=document.getElementById('customSizeRow');
    const customWidthMmEl=document.getElementById('customWidthMm');
    const customHeightMmEl=document.getElementById('customHeightMm');
    const dpiSelectEl=document.getElementById('dpiSelect');
    const bgColorEl=document.getElementById('bgColor');
    function mmToPx(mm,dpi=300){ return Math.round((mm/25.4)*dpi); }
    function setCanvasPreset(preset){
      const designDpi=Number(dpiSelectEl.value)||300; let wPx=0,hPx=0;
      switch(preset){
        case 'Label100x50': wPx=mmToPx(100,designDpi); hPx=mmToPx(50,designDpi); break;
        case 'Label50x30': wPx=mmToPx(50,designDpi); hPx=mmToPx(30,designDpi); break;
        case 'Custom': default: wPx=mmToPx(Number(customWidthMmEl.value)||76,designDpi); hPx=mmToPx(Number(customHeightMmEl.value)||51,designDpi);
      }
      canvas.__designSize={ width:wPx, height:hPx, dpi:designDpi };
      const maxW=Math.min(900, window.innerWidth-420); const maxH=Math.min(700, window.innerHeight-140);
      const scale=Math.min(maxW/wPx, maxH/hPx); canvas.setWidth(Math.floor(wPx*scale)); canvas.setHeight(Math.floor(hPx*scale)); canvas.setZoom(scale);
      canvas.setBackgroundColor(bgColorEl.value||'#ffffff', undefined); 
      drawGrid(); // Redraw grid after canvas resize
      setStatus(`Canvas ${Math.round((Number(customWidthMmEl.value)||76))}x${Math.round((Number(customHeightMmEl.value)||51))} mm @ ${designDpi} DPI`);
    }
    function toggleCustomRow(){ customSizeRow.style.display = sizePresetEl.value==='Custom' ? 'flex':'none'; }
    sizePresetEl.addEventListener('change', ()=>{ toggleCustomRow(); setCanvasPreset(sizePresetEl.value); });
    document.getElementById('btnApplyCustom').addEventListener('click', ()=> setCanvasPreset('Custom'));
    dpiSelectEl.addEventListener('change', ()=> setCanvasPreset(sizePresetEl.value));
    bgColorEl.addEventListener('input', ()=>{ canvas.setBackgroundColor(bgColorEl.value, undefined); canvas.requestRenderAll(); });
    toggleCustomRow(); setCanvasPreset('Custom');
    drawGrid(); // Draw initial grid

    // Ctrl/Cmd + scroll to zoom around cursor (design screen)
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

    // Collapsible panels
    Array.from(document.querySelectorAll('.sidebar .panel h2')).forEach(h=>h.addEventListener('click', ()=> h.parentElement.classList.toggle('collapsed')));


    // Elements
    document.getElementById('btnAddText').addEventListener('click', ()=>{
      const t=new fabric.IText('Double-click to edit', { left: canvas.getWidth()/2-100, top: canvas.getHeight()/2-20, fill:'#111827', fontSize: 18/canvas.getZoom(), fontFamily:'Inter' });
      canvas.add(t); canvas.setActiveObject(t);
    });
    
    // Drawing tools
    document.getElementById('btnAddLine').addEventListener('click', () => {
      const line = new fabric.Line([50, 50, 150, 50], {
        stroke: '#000000',
        strokeWidth: 2,
        selectable: true,
        evented: true
      });
      canvas.add(line);
      canvas.setActiveObject(line);
      setStatus('Line added - drag endpoints to resize');
    });
    
    document.getElementById('btnAddBox').addEventListener('click', () => {
      const box = new fabric.Rect({
        left: 50,
        top: 50,
        width: 100,
        height: 60,
        fill: 'transparent',
        stroke: '#000000',
        strokeWidth: 2,
        selectable: true,
        evented: true
      });
      canvas.add(box);
      canvas.setActiveObject(box);
      setStatus('Box added - drag corners to resize');
    });
    
    document.getElementById('btnAddCircle').addEventListener('click', () => {
      const circle = new fabric.Circle({
        left: 50,
        top: 50,
        radius: 50,
        fill: 'transparent',
        stroke: '#000000',
        strokeWidth: 2,
        selectable: true,
        evented: true
      });
      canvas.add(circle);
      canvas.setActiveObject(circle);
      setStatus('Circle added - drag corners to resize');
    });
    document.getElementById('imgUpload').addEventListener('change', (e)=>{
      const files=e.target.files?Array.from(e.target.files):[]; if(!files.length) return;
      const add=(dataUrl)=>{ if(typeof dataUrl==='string' && dataUrl.startsWith('data:image/svg')){ fabric.loadSVGFromString(atob(dataUrl.split(',')[1]), (objs,opts)=>{ const g=fabric.util.groupSVGElements(objs,opts); const target=Math.min(canvas.getWidth(),canvas.getHeight())*0.5; g.scale(target/Math.max(g.width,g.height)); g.set({left:40,top:40}); canvas.add(g); canvas.setActiveObject(g); }); return; } fabric.Image.fromURL(String(dataUrl), (img)=>{ const target=Math.min(canvas.getWidth(),canvas.getHeight())*0.5; img.scale(target/Math.max(img.width,img.height)); img.set({left:40,top:40}); canvas.add(img); canvas.setActiveObject(img); }); };
      files.forEach(f=>{ const r=new FileReader(); r.onload=ev=>add(String(ev.target.result)); r.readAsDataURL(f); });
      e.target.value='';
    });

    // Template tools with column selectors
    let availableColumns = [];
    
    function populateColumnSelectors(columns) {
      availableColumns = columns;
      const textSelect = document.getElementById('textPlaceholderSelect');
      const qrSelect = document.getElementById('qrPlaceholderSelect');
      
      // Clear existing options except first
      textSelect.innerHTML = '<option value="">Select column for text placeholder</option>';
      qrSelect.innerHTML = '<option value="">Select column for QR placeholder</option>';
      
      columns.forEach(col => {
        const textOption = document.createElement('option');
        textOption.value = col;
        textOption.textContent = col;
        textSelect.appendChild(textOption);
        
        const qrOption = document.createElement('option');
        qrOption.value = col;
        qrOption.textContent = col;
        qrSelect.appendChild(qrOption);
      });
    }
    
    function addTextPlaceholder(){ 
      const selectedColumn = document.getElementById('textPlaceholderSelect').value;
      if (!selectedColumn) {
        setStatus('Please select a column first');
        return;
      }
      const tb = new fabric.Textbox(`{{${selectedColumn}}}`, { 
        left: 40, 
        top: 40, 
        width: Math.min(canvas.getWidth()*0.8, 360), 
        fontFamily: 'Inter', 
        fill: '#111827', 
        fontSize: 16/canvas.getZoom(), 
        lineHeight: 1.2
      }); 
      tb._isPlaceholder = true;
      tb.placeholderKey = selectedColumn;
      canvas.add(tb); 
      canvas.setActiveObject(tb);
      setStatus(`Added text placeholder for column: ${selectedColumn}`);
    } 
    
    function addQrPlaceholder(){ 
      const selectedColumn = document.getElementById('qrPlaceholderSelect').value;
      if (!selectedColumn) {
        setStatus('Please select a column first');
        return;
      }
      const size = Math.min(canvas.getWidth(), canvas.getHeight()) * 0.35; 
      const rect = new fabric.Rect({ 
        left: (canvas.getWidth()-size)/2, 
        top: 20, 
        width: size, 
        height: size, 
        fill: 'rgba(0,0,0,0)', 
        stroke: '#64748b', 
        strokeDashArray: [6,6]
      }); 
      rect._isQRPlaceholder = true;
      rect.qrKey = selectedColumn;
      canvas.add(rect); 
      canvas.setActiveObject(rect);
      setStatus(`Added QR placeholder for column: ${selectedColumn}`);
    } 
    
    document.getElementById('btnAddPlaceholder').addEventListener('click', addTextPlaceholder);
    document.getElementById('btnAddQRPlaceholder').addEventListener('click', addQrPlaceholder);
    
    // Load Headers from XLSX/CSV
    document.getElementById('xlsxUpload').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      
      const isXlsx = file.name.toLowerCase().endsWith('.xlsx');
      const reader = new FileReader();
      
      reader.onload = () => {
        let rows;
        if (isXlsx) {
          try {
            const workbook = XLSX.read(reader.result, { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          } catch (err) {
            setStatus('Error reading XLSX file: ' + err.message);
            e.target.value = '';
            return;
          }
        } else {
          // CSV parsing (simplified)
          const text = String(reader.result || '');
          const lines = text.split('\n');
          rows = lines.map(line => line.split(',').map(cell => cell.trim().replace(/^"|"$/g, '')));
        }
        
        if (!rows.length) {
          setStatus(`${isXlsx ? 'XLSX' : 'CSV'} appears empty`);
          e.target.value = '';
          return;
        }
        
        const headers = rows[0].map(h => String(h || '').replace(/^\uFEFF/, '').trim()).filter(h => h);
        populateColumnSelectors(headers);
        setStatus(`Loaded ${headers.length} columns from ${file.name}`);
        e.target.value = '';
      };
      
      if (isXlsx) {
        reader.readAsArrayBuffer(file);
      } else {
        reader.readAsText(file);
      }
    });

    // Selection style
    document.getElementById('btnApplyStroke').addEventListener('click', ()=>{ const active=canvas.getActiveObjects(); if(!active.length) return; const widthPt=Number(document.getElementById('selStrokeWidth').value)||0; const color=document.getElementById('selStrokeColor').value; const widthPx=(canvas.__designSize?(canvas.__designSize.dpi/72):4.167)*widthPt; active.forEach(o=>o.set({ stroke: color, strokeWidth: widthPx })); canvas.requestRenderAll(); });

    // Delete/Clear
    document.getElementById('btnDelete').addEventListener('click', ()=>{ const active=canvas.getActiveObjects(); if(!active.length) return; active.forEach(o=>canvas.remove(o)); canvas.discardActiveObject(); canvas.requestRenderAll(); });
    document.getElementById('btnClear').addEventListener('click', ()=>{ canvas.clear(); canvas.setBackgroundColor('#ffffff', undefined); canvas.requestRenderAll(); });

    // Save/Load template (JSON)
    document.getElementById('btnSaveTemplate').addEventListener('click', ()=>{
      const data={ 
        version: 2, 
        design: canvas.__designSize, 
        bg: document.getElementById('bgColor').value, 
        objects: canvas.getObjects().filter(o => !o._isGrid && !o.excludeFromExport).map(o => o.toObject(['_isPlaceholder','_isQRPlaceholder','metadata','placeholderKey','qrKey','_isGrid','excludeFromExport'])),
        availableColumns: availableColumns
      };
      const blob = new Blob([JSON.stringify(data,null,2)], {type:'application/json'}); 
      const a = document.createElement('a'); 
      a.href = URL.createObjectURL(blob); 
      a.download = 'template.json'; 
      a.click();
      setStatus('Template saved');
    });
    
    document.getElementById('tplLoad').addEventListener('change', (e)=>{
      const f = e.target.files && e.target.files[0]; 
      if(!f) return; 
      const r = new FileReader(); 
      r.onload = () => { 
        try { 
          const tpl = JSON.parse(String(r.result)); 
          if(tpl.design){ 
            canvas.__designSize = tpl.design; 
            const maxW = Math.min(900, window.innerWidth-420); 
            const maxH = Math.min(700, window.innerHeight-140); 
            const scale = Math.min(maxW/tpl.design.width, maxH/tpl.design.height); 
            canvas.setWidth(Math.floor(tpl.design.width*scale)); 
            canvas.setHeight(Math.floor(tpl.design.height*scale)); 
            canvas.setZoom(scale);
          } 
          if(tpl.bg){ 
            document.getElementById('bgColor').value = tpl.bg; 
            canvas.setBackgroundColor(tpl.bg, undefined);
          } 
          canvas.clear(); 
          fabric.util.enlivenObjects(tpl.objects||[], (objs)=>{ 
            objs.forEach(o => canvas.add(o)); 
            canvas.requestRenderAll(); 
          }); 
          
          // Restore available columns if available
          if (tpl.availableColumns && tpl.availableColumns.length) {
            populateColumnSelectors(tpl.availableColumns);
          }
          
          setStatus('Template loaded.'); 
        } catch(err){ 
          alert('Invalid template'); 
        } 
      }; 
      r.readAsText(f); 
      e.target.value='';
    });
  }

    // === Auto-load default_template.json on startup ===
    (async () => {
      try {
        const response = await fetch('../templates/default_template.json');
        if (!response.ok) throw new Error('Template not found');
        const tpl = await response.json();
        if (tpl.design) {
          const maxW = Math.min(900, window.innerWidth - 420);
          const maxH = Math.min(700, window.innerHeight - 140);
          const scale = Math.min(maxW / tpl.design.width, maxH / tpl.design.height);
          canvas.setWidth(Math.floor(tpl.design.width * scale));
          canvas.setHeight(Math.floor(tpl.design.height * scale));
          canvas.setZoom(scale);
          canvas.__designSize = tpl.design;
        }
        if (tpl.bg) {
          document.getElementById('bgColor').value = tpl.bg;
          canvas.setBackgroundColor(tpl.bg, undefined);
        }
        fabric.util.enlivenObjects(tpl.objects || [], (objs) => {
          objs.forEach(o => canvas.add(o));
          canvas.requestRenderAll();
        });
        if (tpl.availableColumns) {
          populateColumnSelectors(tpl.availableColumns);
        }
        setStatus('Default template loaded automatically.');
      } catch (err) {
        debugWarn('No default template found or failed to load.', err);
      }
    })();

})();


