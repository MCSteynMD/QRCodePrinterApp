## QR Label Designer

Local app split into:
- Designer (password-gated): build templates with placeholders and QR placeholder.
- Runner: load a template and a CSV to generate labels.

Supports:
- 10-character alphanumeric code → QR with caption
- Images/SVG uploads
- Product details block (Description, Bin, PO)
- Auto border around content
- Custom sizes (mm) and DPI; export to PDF

### Run in browser
- Designer: open `designer.html` (password default: `designer`).
- Runner: open `runner.html`.

### Electron app (no installer)
1) Install Node.js 18+.
2) In this folder:
```bash
npm install
npm run dev           # launches the Electron window for local dev
```

#### Build portable binaries
- Windows portable exe:
```bash
npm run build:win
```
Result: `dist/QRLabelDesigner-win32-x64/QRLabelDesigner.exe`

- macOS portable app bundle:
```bash
npm run build:mac
```
Result: `dist/QRLabelDesigner-darwin-x64/QRLabelDesigner.app`

Zip the output folders and share; no installer required.

### Usage tips
- Enter a 10-char alphanumeric stock code and click Generate to add a QR with its caption.
- Upload images/SVGs from the sidebar.
- Use Auto Border to frame content; padding/radius/stroke are configurable.
- Choose presets or set Custom W/H (mm) and DPI; Export PDF produces a print-ready file at true size.

### SharePoint placeholders
- Sidebar includes Site URL and List Name fields plus Load/Save buttons.
- Load fills example data; Save downloads a JSON snapshot of the canvas.
- Real SharePoint auth and list operations will be implemented when details are available.

### Batch CSV
- Two modes:
  - Direct mode (legacy): header `code,desc,bin,old,po` creates labels immediately.
  - Template mode (recommended): Design a label with placeholders, then upload any CSV whose columns match your placeholders.
- Placeholders: add text with tokens like `{{code}}`, `{{desc}}`, `{{bin}}`, or any custom column name from your CSV.
- Add a QR placeholder box to indicate where the QR should render. The QR uses the `code` column only.
- CSV may include `Copies` column; each row will be repeated that many times.
- Use the Batch (CSV) panel to select the file, then Generate PDF to create a multi-page PDF.


