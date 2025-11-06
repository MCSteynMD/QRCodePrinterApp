# QR Code Printer App

A powerful web-based application for designing, generating, and printing QR code labels with batch processing capabilities. Create custom label templates, process data from spreadsheets, and generate high-quality PDFs for printing.

## 🚀 Features

- **📐 Template Designer**: Create custom label templates with drag-and-drop interface
  - Add QR code placeholders linked to data columns
  - Add text fields, images, and shapes
  - Real-time canvas editing with Fabric.js
  - Save and load templates as JSON

- **🔄 Batch Processing**: Process multiple labels from XLSX/CSV files
  - Automatic QR code generation from data columns
  - Support for multiple QR codes per label
  - Configurable copies per row
  - High-quality PDF export

- **⚡ Quick Print**: Generate single labels on the fly
  - Fast label generation without templates
  - Direct QR code input

- **📚 Catalog Management**: Manage product codes and names
  - Import from XLSX/CSV files
  - Flexible column name detection
  - Search and filter capabilities

- **🎨 Advanced Features**:
  - QR code validation (10 alphanumeric characters)
  - Multiple QR placeholders per template
  - Column-based data binding
  - PDF generation with proper sizing and DPI
  - Responsive web interface

## 📋 Requirements

- Modern web browser (Chrome, Firefox, Safari, Edge)
- No server required - runs entirely in the browser
- Internet connection for CDN libraries (Fabric.js, jsPDF, QRCode.js, XLSX.js)

## 🏃 Quick Start

### Option 1: Launch Scripts (Recommended)

**Windows:**
```bash
# Launch main page
scripts\LaunchWeb.bat

# Or launch specific pages
scripts\LaunchWeb.bat runner
scripts\LaunchWeb.bat designer
scripts\LaunchWeb.bat quick
scripts\LaunchWeb.bat catalog
```

**Linux/Mac:**
```bash
# Launch main page
./scripts/LaunchWeb.sh

# Or launch specific pages
./scripts/LaunchWeb.sh runner
./scripts/LaunchWeb.sh designer
./scripts/LaunchWeb.sh quick
./scripts/LaunchWeb.sh catalog
```

### Option 2: Direct Browser

Simply open `index.html` in your web browser. Navigate to specific pages:
- `src/pages/runner.html` - Batch processing
- `src/pages/designer.html` - Template designer
- `src/pages/quick.html` - Quick print
- `src/pages/catalog.html` - Catalog management

### Option 3: Local Server

```bash
# Python 3
python -m http.server 8000
# Then open http://localhost:8000

# Node.js (if you have it)
npx serve .
```

## 📖 Usage Guide

### Creating a Template

1. Navigate to the **Designer** page
2. Upload an XLSX/CSV file to load column headers (optional, but recommended)
3. Design your label:
   - Add text fields, images, shapes
   - Select a column from the dropdown and click "Add QR Placeholder" to add QR codes
   - Position and style elements as needed
4. Save your template as JSON

### Batch Processing

1. Go to the **Runner** page
2. Load your saved template
3. Select an XLSX/CSV file with your data
4. The system will:
   - Read each row from your spreadsheet
   - Generate QR codes based on the columns you associated in the template
   - Create labels for each row
   - Generate a PDF with all labels
5. Download and print the generated PDF

### QR Code Generation Logic

When designing a template, you associate each QR code placeholder with a specific column from your data. At runtime:

1. The system reads the `qrKey` property (column name) from each QR placeholder
2. For each data row, it looks up the value in that column
3. Validates the value (must be exactly 10 alphanumeric characters)
4. Generates a QR code image encoding that value
5. Replaces the placeholder with the generated QR code

**Example:**
- Template has QR placeholder with `qrKey = "Product Code"`
- Data row: `{ "Product Code": "ABC1234567", "Name": "Widget A" }`
- Result: QR code encoding "ABC1234567" is generated

See [QR_CODE_GENERATION_LOGIC.md](QR_CODE_GENERATION_LOGIC.md) for detailed documentation.

### Catalog Import

The catalog system supports flexible import formats. See [CATALOG_IMPORT_FORMAT.md](CATALOG_IMPORT_FORMAT.md) for details on:
- Supported column names
- File format requirements
- Import examples

## 📁 Project Structure

```
QR Code Printer/
├── index.html                 # Main entry point (Runner page)
├── package.json              # Project configuration
├── README.md                 # This file
├── QR_CODE_GENERATION_LOGIC.md  # Detailed QR code logic documentation
├── CATALOG_IMPORT_FORMAT.md  # Catalog import format guide
├── src/
│   ├── pages/                # HTML pages
│   │   ├── runner.html       # Batch processing
│   │   ├── designer.html     # Template designer
│   │   ├── quick.html        # Quick print
│   │   └── catalog.html      # Catalog management
│   ├── js/                   # JavaScript files
│   │   ├── main.js          # Runner functionality
│   │   ├── designer.js      # Designer functionality
│   │   ├── quick.js         # Quick print functionality
│   │   ├── catalog.js       # Catalog functionality
│   │   └── debug-config.js  # Debug configuration
│   ├── css/                  # Stylesheets
│   │   └── styles.css       # Main styles
│   ├── templates/            # Template files
│   │   └── default_template.json
│   └── assets/               # Static assets
├── scripts/                  # Launch scripts
│   ├── LaunchWeb.bat        # Windows launcher
│   └── LaunchWeb.sh         # Unix launcher
└── docs/                     # Additional documentation
    └── README.md            # Detailed docs
```

## 🛠️ Development

### Debug Mode

The application includes a debug logging system that can be toggled for development:

- **Production Mode** (default): `window.DEBUG = false` - No console output
- **Development Mode**: `window.DEBUG = true` - Full console logging

To enable debug mode:
1. Open any HTML file in a text editor
2. Find the debug configuration section
3. Change `window.DEBUG = false` to `window.DEBUG = true`
4. Save and refresh the page

Alternatively, include `src/js/debug-config.js` in your HTML for development builds.

## 🌐 Browser Compatibility

- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

## 📝 Data Format Requirements

### XLSX/CSV Format for Batch Processing

Your spreadsheet should include:
- **Column headers** in the first row
- **Data rows** with values matching your template's column associations
- **Optional "Copies" column** to specify how many copies of each label to generate

### QR Code Validation

QR codes are only generated if the value:
- Is exactly **10 characters** long
- Contains only **alphanumeric characters** (A-Z, a-z, 0-9)
- No spaces or special characters

Valid examples: `ABC1234567`, `1234567890`, `ABCDEFGHIJ`
Invalid examples: `ABC123` (too short), `ABC12345678` (too long), `ABC-123456` (has special char)

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 👤 Author

**Marnus Steyn**

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📧 Support

For issues, questions, or feature requests, please open an issue on the GitHub repository.

---

**Note**: This application runs entirely in the browser and does not require a server. All processing happens client-side for privacy and security.
