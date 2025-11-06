# QR Code Generation Logic Explained

## Overview
Yes, you understand correctly! When you design a template, you choose a column to associate with each QR code placeholder, and that column's value is what gets encoded into the QR code.

## The Complete Flow

### Step 1: Design Phase (Designer Page)

#### 1.1 Load Column Headers
- You upload an XLSX/CSV file (via "Load Headers" button)
- The system reads the first row as column names
- These column names populate the dropdown selectors

```javascript
// Example: If your XLSX has columns:
// Code | Name | Old Code | Bin Location | Purchase Order
// 
// These become available in the dropdowns
```

#### 1.2 Add QR Placeholder
- You select a column from the dropdown (e.g., "New Product Number")
- Click "Add QR Placeholder"
- A dashed rectangle appears on the canvas
- **The system stores the column name** in `qrKey` property:

```javascript
rect._isQRPlaceholder = true;
rect.qrKey = "New Product Number";  // ← This is the column you selected!
```

#### 1.3 Save Template
- When you save the template, it includes:
  - The QR placeholder rectangle (position, size, style)
  - The `qrKey` value (the column name)
  - All other design elements

### Step 2: Runtime Phase (Runner/Quick Print)

#### 2.1 Load Template
- Template is loaded with all placeholders
- Each QR placeholder has its `qrKey` stored

#### 2.2 Process Data Row
When processing a row from your XLSX/CSV:

```javascript
// Example row from your data:
{
  "New Product Number": "ABC1234567",
  "Name": "Widget A",
  "Bin Location": "A-01",
  "Purchase Order": "PO-12345"
}
```

#### 2.3 Find QR Placeholder
The system finds all objects marked as `_isQRPlaceholder`:

```javascript
if (obj._isQRPlaceholder) {
  // This is a QR placeholder!
  // obj.qrKey = "New Product Number"  ← The column you chose
}
```

#### 2.4 Look Up Column Value
The system uses `qrKey` to find the value in the data row:

```javascript
// obj.qrKey = "New Product Number"
// row["New Product Number"] = "ABC1234567"
codeVal = resolvePlaceholderByKey(obj.qrKey, row);
// codeVal = "ABC1234567"
```

#### 2.5 Validate Code
The code must be exactly 10 alphanumeric characters:

```javascript
if (/^[A-Za-z0-9]{10}$/.test(codeVal)) {
  // Valid! Generate QR code
} else {
  // Invalid! Skip this QR code
}
```

#### 2.6 Generate QR Code
If valid, it generates a QR code image:

```javascript
const qrImg = await generateQrImage(codeVal, 1024);
// Creates a QR code image encoding "ABC1234567"
// Positions it where the placeholder rectangle was
canvas.add(qrImg);
```

## Visual Example

### In Designer:
```
1. Upload XLSX with columns: [Code, Name, Old Code]
2. Dropdown shows: "Code", "Name", "Old Code"
3. Select "Code" from dropdown
4. Click "Add QR Placeholder"
5. Dashed rectangle appears on canvas
6. System stores: qrKey = "Code"
```

### When Running:
```
Row 1: { Code: "ABC1234567", Name: "Widget A" }
  → Finds QR placeholder with qrKey = "Code"
  → Looks up row["Code"] = "ABC1234567"
  → Validates: 10 chars ✓
  → Generates QR code with "ABC1234567"

Row 2: { Code: "DEF9876543", Name: "Widget B" }
  → Finds QR placeholder with qrKey = "Code"
  → Looks up row["Code"] = "DEF9876543"
  → Validates: 10 chars ✓
  → Generates QR code with "DEF9876543"
```

## Key Points

### ✅ What You're Correct About:
1. **Column Association**: Yes! You choose a column when designing
2. **Value Pulling**: Yes! The system pulls that column's value from each row
3. **Dynamic Generation**: Each label gets a different QR code based on its row's data

### 🔍 Additional Details:

#### Multiple QR Codes
You can have **multiple QR placeholders**, each with different columns:
- QR Placeholder 1: `qrKey = "New Product Number"` → Uses "New Product Number" column
- QR Placeholder 2: `qrKey = "Old Code"` → Uses "Old Code" column

#### Column Matching Logic
The system tries multiple ways to match column names (case-insensitive, normalized):

```javascript
// Tries these in order:
1. Exact match: row["New Product Number"]
2. Lowercase: row["new product number"]
3. Normalized: row["newproductnumber"] (removes spaces/special chars)
```

#### Validation Rule
**Important**: QR codes only generate if the value is exactly **10 alphanumeric characters**:
- ✅ Valid: "ABC1234567", "1234567890", "ABCDEFGHIJ"
- ❌ Invalid: "ABC123" (too short), "ABC12345678" (too long), "ABC-123456" (has special char)

#### Fallback Behavior
If no `qrKey` is set (old templates), it falls back to:
```javascript
codeVal = row.code || row.CODE || row['new product number'] || ''
```

## Code Flow Diagram

```
DESIGNER:
  Upload XLSX → Extract columns → Populate dropdown
  Select column → Add QR Placeholder → Store qrKey = "Column Name"

TEMPLATE SAVE:
  Save includes: { qrKey: "Column Name", position, size, style }

RUNTIME (Runner/Quick Print):
  Load template → For each row:
    → Find QR placeholders
    → For each placeholder:
      → Read qrKey ("Column Name")
      → Look up row["Column Name"]
      → Validate (10 alphanumeric chars)
      → Generate QR code image
      → Replace placeholder rectangle with QR image
```

## Summary

**Your understanding is correct!** 

1. **Design Time**: You associate a QR placeholder with a specific column from your data
2. **Runtime**: The system looks up that column's value for each row
3. **Generation**: It creates a QR code encoding that value
4. **Result**: Each label gets a unique QR code based on its row's data

The `qrKey` property is the "bridge" between your design (which column?) and your data (what value?).

