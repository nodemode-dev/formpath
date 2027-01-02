---
name: ui-shell
description: The formpath interface shell. Use for panels (Layers, Properties, Color, Swatches, Gradient, Stroke, Transparency, Appearance, Symbols, Artboards, Character, Paragraph and the rest), menus and commands, keyboard shortcuts, dialogs, the dock and workspaces, the rail and its flyouts, the options bar, the stage overlay, styles, tokens and themes.
---

# ui-shell

## Where things are

- `src/app.ts`: the composition root. Panels and groups, the dock, the stage, the text editor, file open and save, export, agents, plugins, about 270 menu commands plus one per tool, the menus, the context menu, the keyboard dispatcher, paste and drop, recovery.
- `@formai/vector/ui/kit` (formvector's kit, shared with FormMorpheus; change it in formai-binaries, never in `vendor/`): the Stage (scene and overlay canvases), the rail (`Rail`, `RailDock`: columns, floating and docking, the more-below hint), the options bar, the text editor, Color, Swatches, Gradient, the libraries, Pattern Options, the Layers panel, the graph, perspective and width point dialogs, `askForm`, the Color Picker and the shared controls (`numField`, `slider`, `seg`, `selectCtl`, `check`, `section`, `row`). `startApp` calls `installKit` once.
- `ui/panels/`: formpath's own panel modules, built from the kit's controls.
- `ui/properties.ts` (Align and Pathfinder), `ui/status.ts`, `ui/tabs.ts`, `ui/home.ts`, `ui/app-dialogs.ts`, `ui/paint-menu.ts` (the color and stroke menus of the options bar).
- `ui/new-document.ts`: the New Document window. Its presets, and the recent and saved settings it keeps, are in `ui/doc-presets.ts`.
- Properties is the kit's `PropertiesPanel`. formpath adds parts to it through `sections` in `app.ts`; the type fields are in `ui/panels/type-fields.ts`.
- Styles: `styles/tokens.css` (every colour, size and z-index), `shell.css`, `panels.css`, `dialogs.css`, `formpath.css`.

## Commands

A command is `{ id, label, keys?, enabled?, checked?, run }` in `app.ts`. Menus list ids; the keyboard dispatcher and native menus read the same table. Never rename an id: agents call them through `run_command`.

## Zero flash

- Build a panel's DOM once in its constructor; update with `patchList` (keyed rows, `create` must fully render the row) and the guarded setters (`setText`, `setClass`, `setStyleVar`, `setHtml` with a key, `setValue`, `setHidden`).
- Queue syncs to one animation frame per panel.
- Reserve widths for changing numbers (`tabular-nums`, `min-width`).
- New z-index needs go in `tokens.css`; popups render into `#overlay-root`.

Run `ui-verification` before hand-back.
