# Manual: paths, color and effects

Combining paths, painting them, and the appearance stack with its live effects. The long form is "Paths and Pathfinder", "Colour and paint" and "Stroke, transparency and appearance" in `docs/MANUAL.md`.

## Paths

- Object, **Path**: Join (Ctrl+J), Average... (Alt+Ctrl+J), Outline Stroke, Outline Stroke to Separate Pieces, Outline Stroke to Separate Edges, Offset Path..., Contour..., Block Shadow..., Reverse Path Direction, Simplify..., Smooth..., Corners..., Expand Corners, Add Anchor Points, Remove Anchor Points, Close Path, Divide Objects Below, Split Into Grid... and Clean Up.
- **Contour** draws stepped outlines around or inside closed shapes and type, blending to a last colour. **Block Shadow** puts one solid shape behind them, swept a distance at an angle. Both make ordinary paths that do not follow the shape afterwards.
- **Live Corners.** With the Direct Selection Tool every corner of a selected path shows a small circle; drag it to round that corner. Object, Path, Corners... sets exact radii.
- **Pathfinder** (Object, **Pathfinder**, or the Pathfinder panel, or Properties with several objects selected): Unite, Minus Front, Intersect, Exclude; Divide, Trim, Merge, Crop, Outline, Minus Back; Hard Mix, Soft Mix..., Trap...; and Pathfinder Options.... Pathfinder returns curves, not polygons.
- **Compound Shape** keeps the shapes live under a shape mode until expanded.
- **Compound Path** (Ctrl+8, release Alt+Shift+Ctrl+8) cuts holes by the fill rule; the Attributes panel sets Non-Zero Winding or Even-Odd.
- **Clipping Mask** (Ctrl+7, release Alt+Ctrl+7) clips objects with the topmost path.
- **Shape Crafter Tool** (Shift+M): drag across regions of the selected shapes to merge them; Alt-drag deletes regions.
- **Fill Regions Bucket** (K) fills an area closed by the selected paths as if they were a coloring book, making a Fill Regions group (Object, **Fill Regions**, Make Fill Regions, Ctrl+Alt+X). The **Fill Regions Selection Tool** (Shift+L) selects its faces and edges. The submenu also has Merge, Release, Gap Options and Expand.

## Color

- **Color panel**: Grayscale, RGB, HSB, CMYK and Web Safe sliders, a hex field and a spectrum. Global and spot swatches show a Tint slider.
- **Swatches**: process, global, spot, tint, gradient, pattern, None and Registration swatches, and color groups as folders. Global and spot swatches recolor every use when edited.
- **Linked Palette** (Window, **Linked Palette**, Alt+Ctrl+L): a color group of global swatches as a palette. Palette from Selection links the selection's colors; editing an entry repaints every linked object; Delete Entry keeps their color or moves them to another entry.
- **Style Palette** (Window, **Style Palette**, Alt+Ctrl+Y): brush profiles, stamps and tiles kept in the document, as thumbnails. A click on a kind under **New Style** makes a style and gives it to the selection; **Apply to Stroke**, **Apply to Fill** and **Remove from Fill** choose where. Stamp styles have Moho's Stroke Brush settings: Size variation and its scale, Spacing, Scatter, Angle jitter and drift, Hue and Brightness drift, Pressure sets opacity, Merge overlaps, One shape per stamp and Random order. A stamp style on a fill covers the shape with stamps.
- **Swatch libraries** (Window, **Swatch Libraries**): Color Themes, Skin Tones, Earth Tones, Metals, Web, Grayscale, Gradients, Patterns, Nature, Color Books and User Defined. Save a library as ASE or as a formpath file.
- **Spot colors** print on their own plate: PDF export writes each as a Separation color space.
- **Recolor Art...** (Edit, **Edit Colors**, or Recolor in Properties): a color wheel, harmonies, Colors to reduce, a list that maps old to new, libraries and presets. Edit Colors also has Invert, Grayscale, Convert to CMYK and Convert to RGB.
- **Color Guide**: harmony rules and tints and shades, warm and cool, vivid and muted.
- **Gradient panel** and **Gradient Tool** (G): linear, radial and freeform gradients with any number of stops; strokes take gradients Within, Along or Across. Gradient Method: Classic or Perceptual, and Dither against banding. **Presets** has the document's gradient swatches and the built-in ones, and the eyedropper beside a stop's color takes a color from anywhere in the window. The color menu in the options bar has the same panel as a tab when the fill or the stroke is a gradient.
- **Mesh Tool** (U): click into a shape to make a gradient mesh, then add lines and color points. Object, **Create Gradient Mesh...** makes one by rows and columns.
- **Eyedropper Tool** (I) picks up fill, stroke and type attributes and applies them to the selection. A click on a picture or a gradient mesh takes the color under the pointer.
- **Patterns**: Object, **Pattern**, Make Pattern opens pattern editing with Pattern Options (tile type, size, spacing, overlap); Done adds the swatch. Edit Pattern changes one.
- Edit, **Color Settings...**, **Assign Profile...** and **Convert to Profile...** manage the document's RGB and CMYK profiles (see [[Manual-Files-and-Export]]).

## Stroke, transparency and appearance

- **Stroke panel**: weight, caps, corners, miter limit, alignment (center, inside, outside), dashes and gaps, arrowheads and width profiles.
- **Transparency panel**: 16 blend modes, opacity, opacity masks (Object, **Opacity Mask**, Make Opacity Mask and the rest), Isolate Blending and Knockout Group.
- **Appearance panel**: every fill, stroke and effect on an object, top to bottom. Add another fill or stroke, hide, reorder and duplicate them. Groups and layers have their own appearance, and their own fills and strokes run along the outlines of the type in them too. The Stroke options change a group's own stroke if it has one, else the strokes inside it.
- **Graphic Styles panel**: keep an appearance as a style and apply it with a click; Window, **Graphic Style Libraries** has ready ones.
- **Brushes panel**: calligraphic, scatter, art, bristle and pattern brushes on any stroke; Window, **Brush Libraries**. New Brush makes one from the selected artwork, and **Keep in My Brushes** gives it to every document. Save Brushes writes a file that FormMorpheus opens too.

## Effects

The Effect menu's effects stay live and editable in the Appearance panel:

- **Apply Last Effect** and **Last Effect...** (Alt+Shift+Ctrl+E) repeat the last one.
- **Document Raster Effects Settings...** sets the resolution raster effects use.
- The vector effects: **3D and Materials** (Extrude & Bevel, Revolve, Inflate, Rotate), **Convert to Shape** (Rectangle, Rounded Rectangle, Ellipse), **Distort & Transform** (Free Distort, Pucker & Bloat, Roughen, Transform, Tweak, Twist, Zig Zag), **Path** (Offset Path, Outline Stroke), **Pathfinder**, **Rasterize**, **Stylize** (Drop Shadow, Feather, Inner Glow, Outer Glow, Round Corners, Scribble) and **Warp** (15 styles).
- **Effect Gallery...** and the raster effect groups under it: Artistic, Blur, Brush Strokes, Distort, Pixelate, Sketch, Stylize, Texture and Video, each previewed as a thumbnail.
- **3D and Materials** (Window, or the Effect menu) has lighting presets, materials and ray-traced rendering; drag the rings on the canvas to turn the object.
- Object, **Expand Appearance** turns the effects into ordinary paths; Object, **Rasterize...** turns art into pixels.

Related: [[User-Manual]] · [[Manual-Drawing-and-Editing]] · [[Engine]]
