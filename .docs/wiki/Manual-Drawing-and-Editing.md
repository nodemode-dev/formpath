# Manual: drawing and editing

Selecting, drawing, reshaping and measuring. The long form is "Selecting", "Drawing", "Transforming", "Measuring and dimensions", "Perspective drawing" and "Graphs" in `docs/MANUAL.md`. Tool names below are the ones the rail shows.

## Selecting

| Tool | Key | What it does |
|---|---|---|
| Selection Tool | V | Click, Shift-click to add or remove, drag a marquee. The bounding box scales (Shift keeps proportions, Alt from the centre) and rotates from just outside a corner. Alt-drag copies; arrows nudge, Shift ten times as far. Ctrl-click again on the same spot selects the object behind. **Select by** Freehand draws a loop: what lies inside is selected, with Include Intersection also what it touches |
| Direct Selection Tool | A | Anchors, handles and segments; drag a segment to reshape the curve |
| Group Selection Tool | | A group inside a group with each click |
| Magic Wand Tool | Y | Everything close to the clicked object by Fill Color, Stroke Color, Stroke Weight, Opacity or Blending Mode, with tolerances |
| Lasso Tool | Q | Anchors inside a freehand loop |

Double-click a group to isolate it; Escape leaves. Right-click the canvas or a row in Layers for Cut, Copy, Paste and the object commands; Clear, last, deletes the selection. The Select menu has **All** (Ctrl+A), **All on Active Artboard** (Alt+Ctrl+A), **Deselect** (Shift+Ctrl+A), **Inverse**, **Next Object Above** and **Below**, **Same** (by fill, stroke, weight, opacity, blending mode, appearance, graphic style, shape, font and more) and **Object** (all paths, text, images, clipping masks, stray points, brush strokes, symbol instances).

## Shapes and lines

Rectangle (M), Rounded Rectangle, Ellipse (L), Polygon, Star, Flare, Line Segment (\\), Arc, Spiral, Rectangular Grid and Polar Grid. Drag to draw (Shift constrains, Alt from the centre), or click for a dialog with exact sizes; arrow keys while dragging change sides, points or grid lines. Rectangles, rounded rectangles, ellipses, polygons and stars stay **live**: Properties, Shape edits their size, corner radius and type (round, inverted, chamfer), pie angles, sides and points, and the corner widgets round them on the canvas. Object, **Shape**, Expand Shape makes them ordinary paths.

## Pen, Curvature and freehand

- **Pen Tool** (P): click for corners, drag for smooth points, click the first point to close, Enter or Escape to end. Over a selected path it adds and deletes points. **Add Anchor Point Tool** (=), **Delete Anchor Point Tool** (-), **Anchor Point Tool** (Shift+C).
- **Curvature Tool** (Shift+~): click points and the curve passes through them; Alt-click for a corner.
- **Pencil Tool** (N) draws a fitted path; **Smooth Tool**, **Path Eraser Tool** and **Join Tool** share its slot.
- **Shaper Tool** (Shift+N): rough gestures become live shapes (rectangle, circle, ellipse, triangle, polygon, line). A scribble over shapes merges, punches or deletes (Operation in the options bar; Alt punches, Shift deletes) and makes a Shaper Group that keeps the shapes.
- **Paintbrush Tool** (B) draws with the brush chosen in **Brush**: Basic, one of the document's brushes from the Brushes panel, or one of **My Brushes**, which every document has. **New Brush** and **Brush Options** beside it open a form with a picture of the brush. **Blob Brush Tool** (Shift+B) draws filled shapes that merge with the same fill; it has the options of the Vector Brush, such as Steadying, Taper, Auto Close, Auto Fill and Snap, with settings of its own.
- **Vector Brush Tool** (Shift+F, in the Paintbrush slot) draws a brush stroke that stays a stroke: width from the pen or the mouse's speed, tapered ends, Smooth or Rope steadying. Any tool can move, scale or turn it and it stays a stroke; **Convert to Path** in the options bar, or Draw as Paths, makes one smooth closed path. **Brush Style** has Plain, the document's styles and the built-in ones (Tapered, Rough, Calligraphic, Dashed, Zigzag, Wavy, Dots along, Stars, Hearts, Leaves, Diamonds, Flowers, Drops, Mixed shapes); a built-in one comes into the Style Palette with its first stroke. **New Style** makes one of your own, also from the selected artwork, and **Keep in My Styles** gives it to every document.
- **Snap** (Off, Low, Medium, High) is one setting for the Vector Brush, Pencil, Paintbrush, Eraser and Stroke Eraser: a line's ends join nearby lines, so they close for Fill, and a small box shows where. The Pencil, Paintbrush, Blob Brush and Vector Brush show the line as it will be while you draw, and the erasers erase while you drag.
- **Stroke Eraser Tool** (Shift+Z, in the Eraser slot) cuts brush strokes and fills along the drag; **Erase** picks Cut Everything, Cut Lines, Cut Fills, Cut Picked or Whole Lines, and `[` and `]` change its size.
- **Fill Tool** (Shift+Y, in the Shape Builder slot) paints the closed area you click with the fill colour; Shift-drag a lasso to fill every closed area in it. A Pencil, Paintbrush or Pen line that runs all round the area takes the colour itself; between Vector Brush strokes or several lines the fill is a new shape behind them. The Selection Tool moves a line and its fill together (double-click the fill to take several lines with it). **Fill gaps** closes openings that look small on the screen. **Close Gap Tool** (Shift+U) draws an invisible line across a wider opening, from one line end to the other.
- **Brush Strokes** panel (Window, Alt+Ctrl+K, in the Stroke group): Smooth Lines, Thicker, Thinner, Weld, Split, Merge, Convert to Path and Convert to Stroke for the selected brush strokes.
- **Eraser Tool** (Shift+E) cuts shapes and brush strokes away (`[` and `]` change its size, Alt-drag erases a rectangle); **Scissors Tool** (C) splits a path where you click; **Knife** cuts along a freehand line.

## Transforming

- Rotate (R), Reflect (O), Scale (S) and Shear: click for the origin and drag; Alt-drag copies; double-click the tool for a dialog.
- **Free Transform Tool** (E) with a widget for Free Transform, Perspective Distort and Free Distort, and Constrain.
- **Pin Warp Tool** (J): pins over the art; drag one and the art bends while the others hold. Shift-click selects several pins, Alt-drag twists, Delete removes pins. Show Mesh and Select All Pins are in the options bar.
- **Width Tool** (Shift+W) drags variable stroke widths; Warp (Shift+R), Twirl, Pucker, Bloat and the others reshape under a brush.
- **Magnet Tool** (Shift+K, in the Warp slot) pulls the anchors inside its circle with their handles, most at the centre and none at the edge, and adds no points. `[` and `]`, Alt-drag or the Radius field change the radius; each drag is one undo step.
- **Direct Selection Tool** (A): **Falloff** in its options bar (0 to 1500 pt) lets the anchors near the dragged ones follow, less the farther they are.
- **Reshape Tool** moves selected points with their neighbours.
- Object, **Transform**: Transform Again (Ctrl+D), Move, Rotate, Reflect, Scale, Shear, Transform Each (Alt+Shift+Ctrl+D), Scale Corners and Reset Bounding Box. The Transform panel and Properties take exact values and arithmetic (100/3).
- Object, **Align** and the Align panel align to the selection, a key object or the artboard, and distribute objects or spacing.
- Object, **Object on Path** spreads objects along a path.
- **Smart Guides** (Ctrl+U) show alignment, equal spacing, angles, path points and intersections.
- **Ruler guides**: drag one out of a ruler, and drag it again with the Selection or Direct Selection Tool to move it, also over an object. Drag it back onto the ruler to remove it. A click on a guide selects the object under it.

## Measuring and dimensions

The **Measure Tool** (in the Eyedropper's slot) drags a distance and angle. The **Dimension Tool** (Shift+I) adds linear, angular and radial dimension objects that keep measuring as the art changes; the options bar sets the type, units and scale.

## Perspective drawing

View, **Perspective Grid** shows a one, two or three point grid (Show Grid, Shift+Ctrl+I). The **Perspective Grid Tool** (Shift+P) drags its widgets; keys 1, 2, 3 and 4 pick the left, horizontal, right or no plane. Shapes drawn while a plane is active land on it. The **Perspective Selection Tool** (Shift+V) brings art onto a plane and moves it there. Object, **Perspective**: Attach to Active Plane, Release with Perspective, Move Plane to Match Object and Edit Text.

## Graphs

The graph tools share one slot (Shift+G): Column, Stacked Column, Bar, Stacked Bar, Line, Area, Scatter, Pie and Radar. Object, **Graph**, **Data...** (Alt+Shift+Ctrl+G) is a spreadsheet; **Type...** switches the type and sets options; **Design**, **Column** and **Marker** use your own art. A graph stays live when moved, scaled or rotated.

Related: [[User-Manual]] · [[Manual-Paths-Color-and-Effects]] · [[Tools]]
