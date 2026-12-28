---
name: files-and-export
description: Files in formpath through MCP. Owns open_file for .fpth, SVG, any PDF or PDF-compatible .ai, EPS, AutoCAD DXF and DWG, and images, place_image, save_project, export_file to SVG, PDF, EPS, DXF, DWG, PNG, JPEG and WebP with scopes, scale, quality, transparency and outlined text, switch_document and document_setup, data merge (variables) and actions played on the open document. Load whenever a file is read, placed, saved or delivered.
---

# files-and-export

## Purpose

Read and write files reliably and deliver exactly the formats asked for. Hands back the list of paths written.

## Preconditions

Paths are absolute, and the folder exists. When the person names a folder like Desktop or Downloads, expand it to the absolute home path.

## Procedure

1. **Open**: `open_file` with a .fpth, .svg, .svgz, any PDF or PDF-compatible .ai, or an image (which opens as a new document). A PDF saved by formpath reopens exactly; any other PDF arrives as one artboard per page with editable paths, gradients, clipping, images and point type, and fonts that are not installed are set in their nearest match. Then `get_document` to see what came in. Encrypted PDFs and .ai files saved without PDF compatibility do not open; say so and ask for an unencrypted or PDF-compatible copy.
   - **EPS**: an EPS written by formpath reopens fully editable; any other EPS is read by running its PostScript (paths, fills, strokes, clipping, gradients, simple text); embedded images are left out and the result says so.
   - **DXF** (ASCII, AutoCAD R12 to 2018): `units` says what one drawing unit is (the file's own units by default), `drawing_scale` multiplies it, `layout` picks Model or a paper space layout, `merge_layers` puts every DXF layer in one layer, `fit_artboard` scales the drawing onto a Letter artboard. DXF layers become layers with their colours and lineweights; blocks, hatches, splines, text and MTEXT come in editable.
   - **DWG** (R2000, R2004, R2007, R2010, R2013 and R2018) opens through `open_file` like a DXF, read by formpath itself, with the same `units`, `drawing_scale`, `layout`, `merge_layers` and `fit_artboard`. R13 and R14 need a DWG converter on the computer (ODA File Converter or LibreDWG dwg2dxf); without one, ask for a DXF saved from the CAD program. Proprietary objects (3D solids, surfaces, tables, add-on entities) are left out and the result lists them.
2. **Place**: `place_image` with x, y and width to put a PNG, JPEG, WebP, GIF, or SVG, EPS or DXF art into the open document. A PDF or .ai takes `page` and `crop` (bounding, art, crop, trim, bleed, media) and arrives as editable art; an agent's image is always embedded (`link` true is refused); a PSD takes `psd_import` (objects or flatten); a TIFF takes `page`.
3. **Save editable**: `save_project` to a .fpth path; everything stays editable. Do this before outlining type or expanding.
4. **Export**: `export_file`; the extension picks the format.
   - A path that already exists is refused and nothing is written. Choose a new name, or pass `replace` true only when the person asked for that file to be replaced.
   - Every `save_project`, `export_file`, `links` unembed and `run_command` or `run_commands` with `save`, `download-project` or `link-unembed` asks the person in the formpath window, even after they chose Always allow; tell them a question is waiting.
   - .svg: scope artboard, document or selection; outline_text true when fonts may be missing where it goes.
   - .pdf: every artboard a page with scope all_artboards; vectors, gradients and transparency kept; formpath reopens it editable.
   - .eps: Level 3 PostScript of an artboard (all_artboards writes a zip with one EPS per artboard); `color` rgb or cmyk; transparency is flattened against what lies below; formpath reopens it editable.
   - .dxf: for CAD. `dxf_version` 2000 (splines, solid hatches for fills, true colours, lineweights) or R12 (polylines with arcs); `units` and `drawing_scale` (100 writes a 1:100 drawing at full size); `outline_text` writes type as outlines instead of TEXT; `scale_lineweights` scales them with the drawing.
   - .dwg: for CAD programs that want the native drawing. Written as an AutoCAD 2000 binary drawing (layers, lines, arcs, circles, ellipses, polylines, splines, text and hatches); `units`, `drawing_scale`, `outline_text` and `scale_lineweights` work as for .dxf, and `dxf_version` R12 is refused because DWG is only written as 2000.
   - .png: scale 2 for crisp screens, transparent true for a cut-out; .jpg with quality; .webp for the web.
5. **Several documents**: `switch_document` by index or name from `get_document`.
6. **Document settings**: `document_setup` units, colour_mode rgb or cmyk (cmyk for print), title.
7. **Data merge** (one design, many variations): `variables` with action make binds a text, image, visibility or graph variable to an object (id); action import takes CSV text whose header row names the variables (image columns hold `asset:[id]` values of images placed with `place_image`; file paths and web addresses are refused) or JSON; action show with an index previews one data set (check with `get_image`), then `export_file` writes it. Action export, one file per data set into a folder, is for the person in the window.
8. **Batch**: `actions` with action list shows the recorded actions; action play runs one on the open document. Action batch over a folder is for the person in the window; an agent opens each file with `open_file`, plays the action and saves with `export_file` or `save_project`.

## Gate

Each export call reported a path and a size in bytes, and the reply lists them.

## Other Form apps

`form_apps` lists the Form apps on this computer that take artwork, and what waits here; only the person can open, place or decline that. `send_to_app` sends the selection, the ids or an artboard to a running one (`kind` vector, picture or layout), and with `back` true returns art to the app it came from. The person is asked here each time, and in the other app before anything opens.

`.cdr` and `.cmx` open with `open_file` (each page an artboard) and place with `place_image` when the vectorimport program is installed; without it the call says what is missing.

## Hands back

Every file path written, with its format.
