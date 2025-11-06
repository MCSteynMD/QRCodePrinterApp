# Catalog Import Format Guide

## Overview
The `importRows` function imports catalog data from XLSX or CSV files. It expects a 2D array format where each row is an array of cell values.

## Supported File Formats
- **XLSX** (.xlsx, .xls)
- **CSV** (.csv)

## Required Format

### Format 1: With Header Row (Recommended)
The first row contains column names, and data rows follow.

**Example:**
```
Code,Name,Old Code
ABC123,Product Name,OLD123
DEF456,Another Product,DEF789
```

**Example with alternative column names:**
```
Product Number,Description,Previous Code
ABC123,Product Name,OLD123
DEF456,Another Product,DEF789
```

### Format 2: No Header Row
If no recognized headers are found but the first row has at least 2 columns, it assumes:
- **Column 0** = Code
- **Column 1** = Name
- **Column 2+** = Optional Old Code (if present)

**Example:**
```
ABC123,Product Name,OLD123
DEF456,Another Product,DEF789
```

## Supported Column Names

The function automatically detects columns by looking for these keywords (case-insensitive):

### Code Column (REQUIRED)
Any of these column names will be recognized:
- `Code`
- `Product Code`
- `Product Number`
- `Product No`
- `SKU`
- `Stock Code`
- `Item Code`
- `Part Number`
- `Part No`

### Name Column (REQUIRED)
Any of these column names will be recognized:
- `Name`
- `Product Name`
- `Description`
- `Desc`
- `Item Name`
- `Item`
- `Product Description`

### Old Code Column (OPTIONAL)
Any of these column names will be recognized:
- `Old Code`
- `Previous Code`
- `Prev Code`
- `Legacy Code`
- `Alternate Code`
- `Alt Code`
- `Old Product Number`
- `Old Product No`

## Examples

### Example 1: Simple CSV with Standard Headers
```csv
Code,Name
ABC123,Widget A
DEF456,Widget B
GHI789,Widget C
```

### Example 2: Excel with Alternative Headers
```
Product Number | Description | Previous Code
--------------|-------------|---------------
ABC123        | Widget A    | OLD001
DEF456        | Widget B    | OLD002
```

### Example 3: CSV without Headers
```csv
ABC123,Widget A,OLD001
DEF456,Widget B,OLD002
GHI789,Widget C,
```

### Example 4: Excel with SKU and Item Name
```
SKU,Item Name,Legacy Code
ABC123,Widget A,OLD001
DEF456,Widget B,OLD002
```

## Column Order

**The column order doesn't matter!** The function will automatically find the correct columns by matching header names.

For example, these are all valid:
```
Name,Code,Old Code        ← Name first
Code,Old Code,Name        ← Code first  
Old Code,Name,Code        ← Old Code first
```

## Important Notes

1. **Code and Name are REQUIRED** - At least one Code column and one Name column must be present
2. **Old Code is OPTIONAL** - If not provided, it will be left empty
3. **Case Insensitive** - Column names are case-insensitive
4. **Automatic Normalization** - Codes are automatically converted to UPPERCASE
5. **Empty Rows Skipped** - Rows with empty code or name will be skipped
6. **Duplicate Handling** - If a code already exists in the catalog, it will UPDATE the existing entry instead of adding a duplicate

## What Gets Imported

Each row becomes a catalog entry with:
- **code**: Uppercase, normalized product code (required)
- **name**: Product name/description (required)
- **oldCode**: Previous/legacy code if provided (optional)

## Validation Rules

- ✅ Row must have a valid Code value
- ✅ Row must have a valid Name value
- ✅ Codes are automatically converted to UPPERCASE
- ✅ Names are trimmed of whitespace
- ❌ Rows missing Code or Name are skipped
- ❌ Empty rows are ignored

## Tips

1. **Use headers** - It's much more reliable than relying on column position
2. **Column names are flexible** - Use whatever matches your data (e.g., "Product Number" instead of "Code")
3. **Old Code is optional** - Don't worry if you don't have this data
4. **Large files work** - The function can handle files with many rows

## Troubleshooting

**Problem:** "No rows imported. Ensure columns Code and Name exist."

**Solutions:**
- Make sure your file has a header row with recognizable column names
- Or ensure your first data row has at least 2 columns (Code in column 0, Name in column 1)
- Check that column names contain keywords like "code", "name", "description", etc.
- Try renaming your columns to match the supported names listed above



