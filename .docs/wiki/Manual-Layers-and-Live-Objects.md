# Manual: layers and live objects

Organizing a document, and the objects that stay editable after you make them. The long form is "Layers and objects", "Live objects", "Variables and data merge" and "Actions, batch and history" in `docs/MANUAL.md`.

## Layers

- The **Layers** panel shows layers, sublayers, groups and objects in stacking order, each layer with its own color for selections. Click the eye to hide, the lock to lock; drag rows to restack.
- Double-click a layer for its options (name, color, template, show, lock, print, dim images); double-click an object to rename it.
- The panel menu has Duplicate Layer, Duplicate Selection, Merge Selected, Flatten Artwork, Collect in New Layer and more.
- Object, **Arrange**: Bring to Front (Shift+Ctrl+]), Bring Forward (Ctrl+]), Send Backward (Ctrl+[), Send to Back (Shift+Ctrl+[) and Send to Current Layer.
- Object: **Group** (Ctrl+G), **Ungroup** (Shift+Ctrl+G), **Ungroup All**, **Isolate Selected Group**, **Lock Selection** (Ctrl+2), **Unlock All** (Alt+Ctrl+2), **Hide Selection** (Ctrl+3), **Show All** (Alt+Ctrl+3).

## Symbols

Object, **Symbol**, **New Symbol...** (F8) stores art in the Symbols panel and turns the selection into an instance. Edit Symbol, Exit Symbol Editing Mode, Redefine Symbol, Duplicate Symbol, Replace Symbol, Reset Symbol Overrides, Break Link to Symbol and Symbol Options... are in the same submenu. Every instance updates when the symbol changes. The **Symbol Sprayer Tool** (Shift+S) sprays instances. Window, **Symbol Libraries** has ready-made symbols.

## Blends and repeats

- **Blend** (Blend Tool, W, or Object, **Blend**, Make Blend, Alt+Ctrl+B): smooth color, a number of steps or a distance, along a straight spine or a path you choose with Replace Spine. Release Blend, Blend Options... and Expand Blend.
- **Repeat** (Object, **Repeat**): Radial, Grid and Mirror, editable in Repeat Options... until released or expanded.

## Interlace

Object, **Interlace**, Make Interlace turns two or more overlapping objects into an interlace object; the **Interlace Tool** (Shift+J) clicks an overlap to swap which object is in front there. Release Interlace and Edit Interlace.

## Envelopes

Object, **Envelope Distort**: Make with Warp... (Alt+Shift+Ctrl+W), Make with Mesh... (Alt+Ctrl+M) or Make with Top Object (Alt+Ctrl+C). Edit Contents and Edit Envelope switch what you edit; Reset with Warp and Reset with Mesh; Release; Envelope Options...; Expand.

## Image Trace and links

- File, **Place...** (Shift+Ctrl+P) brings in an image, PDF, `.ai`, PSD or TIFF; **Place Linked...** keeps it linked to its file.
- Object, **Trace Image**: Trace Image makes a tracing object that keeps the image, so the Image Trace panel's settings (preset, mode, threshold, paths, corners, noise) change it live; Make Trace Image and Expand, Release Trace Image, Expand Trace Image, Embed Image.
- Object, **Links**: Relink..., Relink All Instances..., Relink Missing Links from Folder..., Update Link, Update All Modified Links, Embed Image, Unembed... and Link Info....

## Variables and data merge

Window, **Variables** binds data to objects (Text String, Linked File, Visibility, Graph Data). Capture Data Set records the bound objects; Import Data Sets reads CSV or JSON; Export Variations writes one PNG, SVG or PDF per data set.

## Actions, batch and history

- **Actions** (Window) records steps into action sets kept in the engine's library. Play runs the picked action; each step can be left out or shown with its dialog.
- File, **Automate**: Play Action, **Batch...** (an action on every `.fpth`, SVG and PDF in a folder), New Document from History State and History Options....
- **History** (Window) jumps to any recent state. Preferences, History & Cache sets how many undo steps are kept.

Related: [[User-Manual]] · [[Manual-Files-and-Export]] · [[Project-Format]]
