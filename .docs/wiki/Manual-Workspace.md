# Manual: the workspace

Where everything sits in the formpath window. The long form is "Getting started", "The workspace" and "Artboards" in `docs/MANUAL.md`.

## The window

- **Title bar and menus.** File, Edit, Object, Type, Select, Effect, View, Plugins, Window and Help (see [[Manual-Menus]]). On macOS they are in the menu bar at the top of the screen; on Windows and Linux formpath draws its own title bar with the menus inside it, and on Linux View, **Use the Desktop's Titlebar** puts the desktop's title bar back with the menus in a row under it. The title bar also has the workspace switcher and the Claude Code and Terminal buttons.
- **Document tabs** under the title bar, one per open document. Close (Ctrl+W) closes one.
- **The rail** on the left holds the tools. Tools that share a slot open from a flyout: hold the button or right-click it. The `•••` button lists the hidden tools and opens Edit Toolbar, where you choose which slots the rail shows. Window, **Two-Column Toolbar** gives it two columns.
- **Fill and Stroke** sit at the foot of the rail. Click one to make it active; X swaps which is active, Shift+X swaps the paints, D restores a black stroke and white fill; double-click one to pick a color. The three buttons under them set the active one to a color (,), a gradient (.) or none (/).
- **The options bar** along the top shows the active tool's options. Window, **Control Bar** shows or hides it.
- **Properties** (the column beside the stage) shows what matters for the selection: transform, fill, stroke, opacity and quick actions such as Offset Path and Outline Stroke; for type, the main Character and Paragraph settings too; with nothing selected, the document's units, artboards, rulers and grids. Window, **Properties Column**.
- **Panels** dock on the right in groups: Color, Swatches, Gradient, Color Guide; Stroke, Transparency, Brushes, Attributes; Appearance, Graphic Styles; Symbols, Artboards, Links, Image Trace; Navigator, Info, History, Actions, Variables; Layers; Transform, Align, Pathfinder, Pattern Options; Character, Paragraph, Glyphs. Drag a tab to another group. The Window menu lists every panel; **Reset Workspace** puts them back.
- **Workspaces** in the title bar, and Window, **Workspace**, arrange the panels for a kind of work: Essentials, Essentials Classic, Painting, Typography, Layout, Web and **Canvas Only**, plus ones you save with **Save Workspace...**. Canvas Only puts every panel on the thin icon rail, each opening as a popup, and gives the dock's column and the rulers' room to the canvas; Tab then hides the rail and the tools too. Preferences, Workspace, **Lock workspace** stops panels from moving.
- **Help Bar** (View) shows the active tool, its key and a hint under the canvas. **Contextual Task Bar** (Window) floats a few next steps under the selection.
- **Screen modes** (View, **Screen Mode**, or F to cycle): Normal Screen Mode, Full Screen Mode with Menu Bar, Full Screen Mode. Tab shows or hides the panels.

## Home

Home lists the projects in your library, recent files and the three demos (Poster and type, Icons and a logo, Patterns and colour), each opening as a new unsaved document. Help, **Demos** opens them too. Preferences, General, Startup decides whether Home shows at launch and when the last document closes.

## Artboards

- A document holds any number of artboards, each with a name, position and size, up to 163,440 pt on a side.
- The **Artboard Tool** (Shift+O) draws new artboards, moves them (with their art, or alone), resizes them by their handles and deletes the selected one with Delete. Alt-drag duplicates.
- The Artboards panel lists them: click to make one active, double-click to rename, and the options button sets exact size and position.
- Object, **Artboards**: Convert to Artboards (from the selection), Rearrange All Artboards, Fit to Artwork Bounds, Fit to Selected Art and Artboard Options.
- Rulers measure from the active artboard's top-left corner. Export and Print work per artboard.

## Viewing

| Action | Keys |
|---|---|
| Zoom In, Zoom Out | Ctrl+=, Ctrl+- |
| Fit Artboard in Window, Fit All in Window | Ctrl+0, Alt+Ctrl+0 |
| Actual Size | Ctrl+1 |
| Outline and Preview | Ctrl+Y |
| Hand (or hold Space), Rotate View, Zoom | H, Shift+H, Z |
| Reset Rotate View | Shift+Ctrl+1 |
| Rulers, Show Guides, Show Grid, Smart Guides | Ctrl+R, Ctrl+;, Ctrl+', Ctrl+U |

View, **Interface Size** zooms the whole window (50% to 200%). Preferences, Tools, Zoom and Scroll decides whether the wheel zooms or scrolls.

Related: [[User-Manual]] · [[Manual-Menus]] · [[Keyboard-Shortcuts]]
