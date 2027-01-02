# Manual: files, saving and export

Projects, opening and placing, saving, and every way out of formpath. The long form is "Getting started" and "Saving and exporting" in `docs/MANUAL.md`; the developer side is on [[Project-Format]].

## Projects and the library

- A formpath project is a `.fpth` file. It keeps everything editable: artboards, layers, live shapes, effects, symbols, swatches, styles, brushes and the images inside (linked images keep their link and a cached preview).
- File, **Save** (Ctrl+S) keeps the document in the library; a save that would overwrite a newer copy writes a conflict copy instead. **Save As...** (Shift+Ctrl+S) names a copy.
- File, **Download Project (.fpth)** (Alt+Ctrl+S) writes the `.fpth` to your downloads. On Android it goes through the save sheet, and File, **Send a Copy...** hands it to another app.
- File, **Open** (Ctrl+O) lists the library's projects; **Open from Disk...** opens `.fpth`, SVG and SVGZ, PDF and PDF-compatible `.ai`, EPS, DXF, DWG, PSD, TIFF, `.ase` swatch files and PNG, JPEG, WebP and GIF images as new documents. **Open Recent** lists the latest files.
- Dropping files on the stage opens them; dropping them while a document is open places them.
- The library folder is shown and moved in Preferences, File Handling, Library. Preferences, File Handling also decides whether the documents open at quit reopen at the next start, and how long recovery data is kept.

## New documents

File, **New...** (Ctrl+N) has presets under **Mobile**, **Web**, **Print**, **Film & Video**, **Art & Illustration**, **Branding** and **Social**. Click one to fill in the details beside it, or double-click it to create the document at once.

- **Preset Details**: name, width, height, units (points, pixels, millimetres, centimetres, inches or picas), number of artboards, orientation, bleed for each side (the link keeps them the same) and **Background Contents** (transparent, white, black or a color of your own).
- **Advanced Options**: **Color Mode** (RGB or CMYK) and the resolution of raster effects.
- **Recent** lists the settings you used last. The button beside the name keeps the settings as a preset under **Saved**, where you can delete it.

File, **Document Setup...** (Alt+Ctrl+P) changes units and bleed later; File, **Document Color Mode** switches RGB Color and CMYK Color.

## Export

File, **Export**:

| Command | What it writes |
|---|---|
| Export for Screens... (Alt+Ctrl+E) | Chosen artboards at several scales and formats in one ZIP |
| Export As... (Ctrl+E) | SVG, PDF, EPS, DXF, PNG, JPEG or WebP of the active artboard, every artboard, or the selection |
| SVG... | Gradients, patterns, clipping, masks, symbols and type; optionally formpath's editing data so it reopens editable |
| PDF... | Every artboard as a page with real vector paths, smooth shadings, transparency, live searchable type with embedded fonts, printer's marks and bleed; formpath reopens its own PDFs editable |
| EPS... | Level 3 PostScript per artboard, RGB or CMYK |
| AutoCAD Interchange (DXF)... | AutoCAD 2000 or R12, with units and scale |
| AutoCAD Drawing (DWG)... | An AutoCAD 2000 binary drawing |
| PNG..., PNG-8..., GIF..., JPEG..., WebP..., BMP..., TIFF... | Raster at a resolution in ppi, with Art Optimized, Type Optimized or no anti-aliasing; PNG-8 and GIF reduce colors; TIFF in RGB or CMYK |
| Photoshop (PSD)... | A flattened composite, and with Write Layers, groups, editable type layers and shape layers |
| Collect for Export as Single Asset, as Multiple Assets | Adds the selection to the Asset Export panel, which exports each asset cropped to its art |

An artboard **Range** (All, Current, or numbers such as 1-3,5) picks what to export: PDF puts them in one file, the others write one file per artboard in a zip. Raster export above 16,384 pixels a side offers tiles.

On Android every export and Download Project goes out through Android's save sheet (ACTION_CREATE_DOCUMENT); there is no download folder.

## Placing

File, **Place...** (Shift+Ctrl+P) takes images, PDF and `.ai` pages (crop to bounding box, art or media; linked as a picture or embedded as editable paths, type and images), PSD (flattened or with layers as objects) and TIFF. **Place Linked...** keeps the link.

## Print and package

- File, **Print...** (Ctrl+P): paper, orientation, scaling (fit, percent or tiled pages), printer's marks and bleed.
- File, **Package...** copies the document, its linked images and its fonts into one folder with a report.
- View, **Overprint Preview** (Alt+Shift+Ctrl+Y), Window, **Separations Preview** and **Ink Manager...** check print output.
- File, **Send To** sends the selection or the active artboard to another Form app on this computer as vector artwork, a picture or a page layout. Apps that run come first; an installed one that does not run opens first. What another app sends waits in a notice with **Open**, **Place** and **Decline**. **Send Back** returns art to the app it came from, and there **Replace Original** puts it in place of the original in one undo step.
- `.cdr` and `.cmx` drawings open with each page as an artboard, or are placed as a group, through a small separate program, vectorimport. The first such file offers to install it into the data folder; `VECTORIMPORT_BIN` names your own build instead.
- File, **Send to NodeMode** sends the active artboard as an image to a NodeMode canvas (its address is in Preferences, Plugins, Connected Apps).

## Color management

Edit, **Color Settings...** picks the document's RGB and CMYK working profiles (installed, system or loaded `.icc` files), the rendering intent and black point compensation. **Assign Profile...** and **Convert to Profile...** change a document's profile. Preferences, File Handling, Color Management sets the defaults for new documents and whether an opened file's own CMYK profile wins. View, **Proof Setup** and **Proof Colors** soft-proof on screen.

## What does not open

Encrypted PDFs ask for their password. `.ai` files saved without PDF compatibility, mesh shadings, tiling patterns and some scanned image formats in PDFs do not come in; a message names what was left out. Images inside an EPS are left out.

Related: [[User-Manual]] · [[Project-Format]] · [[Manual-Desktop-and-Android]]
