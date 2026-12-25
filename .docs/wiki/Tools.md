# Tools

Tools live in formvector's `tools/` (`@formai/vector/tools`, source in formai-binaries; see [[Formvector]]), one module per family, and register through `registerTool` in `tools/registry.ts`. A tool is an object with an id, a label, a group (its rail slot), an order, a shortcut, an icon and handlers: `down`, `move`, `up`, `hover`, `dblclick`, `keydown`, `cancel`, `activate`, `deactivate`, `overlay` and `options`.

| Module | Tools |
| --- | --- |
| `select.ts` | Selection, Direct Selection, Group Selection, Magic Wand, Lasso |
| `pen.ts` | Pen, Add and Delete Anchor Point, Anchor Point, Curvature |
| `draw.ts` | Rectangle, Rounded Rectangle, Ellipse, Polygon, Star, Flare, Line Segment, Arc, Spiral, Rectangular and Polar Grid |
| `freehand.ts` | Pencil, Smooth, Path Eraser, Join, Paintbrush, Blob Brush, Eraser, Scissors, Knife |
| `transform.ts` | Rotate, Reflect, Scale, Shear, Free Transform, Reshape, Width, Warp, Twirl, Pucker, Bloat |
| `paint.ts` | Eyedropper, Gradient, Mesh, Fill Regions Bucket, Fill Regions Selection, Shape Crafter, Blend, Symbol Sprayer, Measure |
| `puppet.ts` | Pin Warp (pins over an as-rigid-as-possible mesh from `engine/puppet.ts`) |
| `shaper.ts` | Shaper (gesture recognition and scribbles into Shaper Groups from `engine/shaper.ts`), Interlace Tool (the editing mode of interlace objects from `engine/intertwine.ts`) |
| `dimension.ts` | Dimension (linear, angular and radial dimension objects from `engine/dimension.ts`) |
| `perspective.ts` | Perspective Grid (drags the grid's widgets) and Perspective Selection (brings art onto a plane, moves, copies and scales it in plane space); the grid model, projection and attachments are `engine/perspective.ts`, and `draw.ts` draws the shape tools onto the active plane |
| `graph.ts` | Column, Stacked Column, Bar, Stacked Bar, Line, Area, Scatter, Pie and Radar Graph (live graph groups from `engine/graph.ts`; the Graph Data window is formpath's `frontend/src/ui/panels/graph-data.ts`) |
| `type.ts` | Type, Area Type, Type on a Path, Vertical Type, Vertical Area Type, Vertical Type on a Path, Touch Type |
| `view.ts` | Hand, Rotate View, Zoom, Artboard |
| `extras/vbrush/` | Vector Brush (Shift+F, Paintbrush slot): a `stroke` node (centre line, widths, style); Brush Style; Convert to Path; the Snap it shares with the Pencil, Paintbrush and erasers (`snap-ends.ts`) |
| `extras/erase/` | Stroke Eraser (Shift+Z, Eraser slot): cuts strokes and fills, five Erase modes |
| `extras/fill/` | Fill (Shift+Y) and Close Gap (Shift+U), Shape Builder slot: fill closed areas between lines, invisible gap lines; `shapes.ts` tells the Selection tool which line and fill make one shape |
| `extras/magnet/` | Magnet (Shift+K, Warp slot): pulls anchors and handles inside the circle by (1-(d/r)^2)^3 and adds no points |
| `extras/palette/` | The Linked Palette panel module (not a tool); formpath shows it as a tab in the Color group |
| `extras/strokes/` | The Brush Strokes panel module; a tab in the Stroke group |
| `extras/styles/` | The Style Palette panel module, the style kinds, stamps on lines and fills; a tab in the Stroke group |

The extras (ported from FormMorpheus) register through `registerExtras(ICONS, { set: 'all', strokeKind: true })` in `startApp`, after the built-in tools, so formpath has the same tools as FormMorpheus and brush strokes are `stroke` nodes; `setDirectFalloff(true)` gives Direct Selection its Falloff option. Panel modules from `ALL_EXTRA_PANELS` are drawn by the options bar renderer (`OptionsBar.build`) as dock tabs in their home group. Every exporter lowers the document first (`io/lower.ts`), so strokes are written as the paths they draw; the formpath data embedded in SVG, PDF and EPS keeps them as strokes.

The stage hands each tool a `ToolContext`: the engine, the view, the paint tokens, `snap` (point, grid, smart alignment and angle construction) and `snapRect`, `redraw`, `typeAt` and `invalidateTargets`.

A new tool is a new module in formvector that calls `registerTool`, imported once from formvector's `tools/index.ts`; formpath gets it when its pin moves to the formvector release that has it. Nothing else changes. The paths in this table are inside formvector.
