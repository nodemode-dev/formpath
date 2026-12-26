# Manual: menus

The menus as formpath v0.73.0 builds them in `frontend/src/app.ts`. Ctrl is Cmd on macOS, Alt is Option. Keys for tools and the most used commands are on [[Keyboard-Shortcuts]]; Edit, **Keyboard Shortcuts...** (Alt+Shift+Ctrl+K) lists and changes every one. Every command is also in Search commands at the top of the window. Right-clicking the canvas opens a context menu with the common edits, Transform, Arrange, Select, masks, outlines and Collect in New Layer.

## File

New... (Ctrl+N) · Open (Ctrl+O) · Open from Disk... (Shift+Ctrl+O) · Open Recent (with Clear Recent) · Close (Ctrl+W) · Save (Ctrl+S) · Save As... (Shift+Ctrl+S) · Download Project (.fpth) (Alt+Ctrl+S) · Send a Copy... (Android only) · Place... (Shift+Ctrl+P) · Place Linked... · **Automate** (Play Action, Batch..., New Document from History State, History Options...) · **Export** (Export for Screens... Alt+Ctrl+E, Export As... Ctrl+E, SVG..., PDF..., EPS..., AutoCAD Interchange (DXF)..., AutoCAD Drawing (DWG)..., PNG..., PNG-8..., GIF..., JPEG..., WebP..., BMP..., Photoshop (PSD)..., TIFF..., Collect for Export as Single Asset, Collect for Export as Multiple Assets) · Package... · Document Setup... (Alt+Ctrl+P) · **Document Color Mode** (RGB Color, CMYK Color) · Send To (the Form apps that take artwork) · Send Back · Send to NodeMode · Print... (Ctrl+P)

## Edit

Undo (Ctrl+Z) · Redo (Shift+Ctrl+Z) · Cut (Ctrl+X) · Copy (Ctrl+C) · Paste (Ctrl+V) · Paste in Front (Ctrl+F) · Paste in Back (Ctrl+B) · Paste in Place (Shift+Ctrl+V) · Paste on Selected Artboards · Clear (Delete or Backspace) · Find and Replace... · **Spelling** (Auto Spell Check, Check Spelling... Ctrl+I, Edit Custom Dictionary...) · Color Settings... · Assign Profile... · Convert to Profile... · **Edit Colors** (Recolor Art..., Generative Recolor when generative features are on, Invert, Grayscale, Convert to CMYK, Convert to RGB) · Keyboard Shortcuts... (Alt+Shift+Ctrl+K) · Preferences... (Ctrl+K)

## Object

**Transform** (Transform Again Ctrl+D, Move, Rotate, Reflect, Scale, Shear, Transform Each... Alt+Shift+Ctrl+D, Scale Corners, Reset Bounding Box) · **Arrange** (Bring to Front, Bring Forward, Send Backward, Send to Back, Send to Current Layer) · **Pathfinder** · **Object on Path** (Attach to Path, Arrange on Path..., Release from Path) · **Align** · Group (Ctrl+G) · Ungroup (Shift+Ctrl+G) · Ungroup All · Isolate Selected Group · Lock Selection (Ctrl+2) · Unlock All (Alt+Ctrl+2) · Hide Selection (Ctrl+3) · Show All (Alt+Ctrl+3) · Expand... · Expand Appearance · Rasterize... · Create Gradient Mesh... · **Path** · **Shape** · **Pattern** (Make Pattern, Edit Pattern, AI Patterns) · **Generative** (AI Vector from Text, Shape Fill...; shown when generative features are on) · **Repeat** (Radial, Grid, Mirror, Release, Repeat Options...) · **Blend** (Make Blend Alt+Ctrl+B, Release Blend Alt+Shift+Ctrl+B, Blend Options..., Expand Blend, Replace Spine) · **Envelope Distort** · **Perspective** · **Trace Image** · **Links** · **Fill Regions** · **Interlace** · **Graph** (Type..., Data... Alt+Shift+Ctrl+G, Design..., Column..., Marker...) · Barcode... (QR Code, EAN-13, EAN-8, UPC-A, Code 128; on a selected code it changes that code) · **Text Wrap** · **Clipping Mask** (Make Ctrl+7, Release Alt+Ctrl+7) · **Compound Path** (Make Ctrl+8, Release Alt+Shift+Ctrl+8) · **Compound Shape** · **Opacity Mask** · **Symbol** (New Symbol... F8 and the rest) · **Artboards**

The submenus are described on [[Manual-Paths-Color-and-Effects]], [[Manual-Drawing-and-Editing]] and [[Manual-Layers-and-Live-Objects]].

## Type

Character (Ctrl+T) · Paragraph (Alt+Ctrl+T) · Character Styles · Paragraph Styles · Glyphs · Tabs · Hyphenation... · Justification... · Area Type Options... · **Type on a Path** (Rainbow, Skew, 3D Ribbon, Stair Step, Gravity, Type on a Path Options...) · **Threaded Text** (Create, Release Selection, Remove Threading) · Convert Point and Area Type · **Type Orientation** (Horizontal, Vertical) · Create Outlines (Shift+Ctrl+O) · Edit Text · Find and Replace... · Find Font... · Font Match (generative) · **Change Case** (UPPERCASE, lowercase, Title Case, Sentence case)

## Select

All (Ctrl+A) · All on Active Artboard (Alt+Ctrl+A) · Deselect (Shift+Ctrl+A) · Inverse · Next Object Above (Alt+Ctrl+]) · Next Object Below (Alt+Ctrl+[) · **Same** · **Object**

## Effect

Apply Last Effect · Last Effect... (Alt+Shift+Ctrl+E) · Document Raster Effects Settings... · the vector effect groups (3D and Materials, Convert to Shape, Distort & Transform, Path, Pathfinder, Rasterize, Stylize, Warp) · Effect Gallery... · the raster groups (Artistic, Blur, Brush Strokes, Distort, Pixelate, Sketch, Stylize, Texture, Video)

## View

Outline or Preview (Ctrl+Y) · Zoom In (Ctrl+=) · Zoom Out (Ctrl+-) · Fit Artboard in Window (Ctrl+0) · Fit All in Window (Alt+Ctrl+0) · Actual Size (Ctrl+1) · Zoom to Selection · Reset Rotate View (Shift+Ctrl+1) · **Interface Size** · Show Edges (Ctrl+H) · Show Bounding Box (Shift+Ctrl+B) · Show Transparency Grid (Shift+Ctrl+D) · Overprint Preview (Alt+Shift+Ctrl+Y) · **Proof Setup** (Customize..., Working CMYK, installed CMYK profiles, Monitor RGB) · Proof Colors · Show Artboards · the gradient annotator, Show Corner Widget and text threads toggles · Help Bar · Use the Desktop's Titlebar (Linux) · Rulers (Ctrl+R) · **Guides** (Show Guides Ctrl+;, Lock Guides Alt+Ctrl+;, Make Guides Ctrl+5, Release Guides Alt+Ctrl+5, Clear Guides) · Smart Guides (Ctrl+U) · **Perspective Grid** (Show Grid, Lock Grid, Snap to Grid, Define Grid..., One, Two and Three Point Perspective, Grid Presets..., Save Grid as Preset..., the active plane) · Show Grid (Ctrl+') · Snap to Grid (Shift+Ctrl+') · Snap to Point (Alt+Ctrl+') · Snap to Pixel · **Screen Mode** (Normal Screen Mode, Full Screen Mode with Menu Bar, Full Screen Mode) · Show or Hide Panels (Tab)

## Plugins

Manage Plugins..., then one command per installed plugin.

## Window

Assistant (Alt+Ctrl+I) · Chat with Claude (Alt+Shift+Ctrl+H) · Claude Code (Alt+Shift+Ctrl+C) · Terminal (Alt+Shift+Ctrl+T) · New Terminal · Contextual Task Bar · Generative Features · Document Info · Separations Preview · Ink Manager... · Create Swatch Info · every panel by name · **Brush Libraries** · **Graphic Style Libraries** · **Swatch Libraries** · **Symbol Libraries** · Properties Column · Control Bar · Two-Column Toolbar · Reset Workspace

## Help

formpath Help (F1) · **Demos** · Keyboard Shortcuts... · Copy Error Log · About formpath

Related: [[User-Manual]] · [[Keyboard-Shortcuts]] · [[UI-Shell]]
