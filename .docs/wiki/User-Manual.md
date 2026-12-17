# User Manual

This is the manual for the person who draws in formpath, the vector illustration editor of the form family. It follows the full manual in the repository, `docs/MANUAL.md`, which is also in the app (Help, **formpath Help**, F1, where you can search it and ask it questions), and it uses the labels the app shows in v0.73.0. Where the two disagree, these pages follow the code; the differences are listed at the foot of this page.

On macOS read Cmd where these pages say Ctrl, and Option where they say Alt.

## The pages

| Page | What it covers |
|---|---|
| [[Manual-Workspace]] | Home, the rail of tools, the options bar, Properties, the panels and workspaces, screen modes, artboards, the Help Bar and the Contextual Task Bar |
| [[Manual-Drawing-and-Editing]] | Selecting, shapes, the Pen, Curvature, Pencil, Shaper, brushes, erasing and cutting, transforming, Pin Warp, measuring, dimensions, perspective and graphs |
| [[Manual-Paths-Color-and-Effects]] | Paths and Pathfinder, Live Corners, Shape Crafter and Fill Regions, color, swatches, gradients, mesh, patterns, stroke, transparency, appearance, effects and 3D |
| [[Manual-Type]] | Point, area, vertical and path type, Character and Paragraph, OpenType, styles, threading, wrap, outlines and spelling |
| [[Manual-Layers-and-Live-Objects]] | Layers, symbols, blends, repeats, interlace, envelopes, Image Trace, links, variables, actions and history |
| [[Manual-Files-and-Export]] | Projects, opening, placing, saving, every export format, print, package and color management |
| [[Manual-Menus]] | Every menu as the app builds it; the keys are on [[Keyboard-Shortcuts]] |
| [[Manual-Preferences]] | Every page of Preferences |
| [[Manual-Assistant-and-Agents]] | The Assistant, generative features, the terminal dock, outside agents over MCP and plugins |
| [[Manual-Desktop-and-Android]] | What differs on macOS, Windows, Linux and Android, and touch use |

## Your first drawing, step by step

1. Start formpath. The Home screen lists your projects and the three demos.
2. File, **New...** (Ctrl+N): pick a preset (Letter, A4, Web 1920 x 1080, Post 1080 x 1080 and more) or a custom size, the number of artboards, and RGB or CMYK.
3. Press M for the Rectangle tool and drag on the artboard. Shift keeps a square.
4. Double-click the Fill swatch at the foot of the rail and choose a color.
5. Press P for the Pen: click for corners, drag for smooth points, click the first point to close.
6. Press V, select both shapes, and choose Unite in Properties (or Object, **Pathfinder**, Unite).
7. File, **Save** (Ctrl+S) keeps an editable `.fpth` in the library.
8. File, **Export**, **Export As...** (Ctrl+E) writes SVG, PDF, PNG and the other formats.

## Common tasks

**Round the corners of a rectangle.** Select it with the Selection tool and drag a corner widget (the small circle inside a corner), or type the radius in Properties, Shape. Alt rounds one corner.

**Put text on a curve.** Draw a path, choose Type on a Path from the Type tool's flyout, and click the path. See [[Manual-Type]].

**Make a logo from overlapping shapes.** Select the shapes and drag across regions with the Shape Crafter Tool (Shift+M) to merge them; Alt-drag deletes regions. See [[Manual-Paths-Color-and-Effects]].

**Turn a photo into vectors.** File, **Place...**, then Object, **Trace Image**. See [[Manual-Layers-and-Live-Objects]].

**Export every artboard as PNG for screens.** File, **Export**, **Export for Screens...** (Alt+Ctrl+E). See [[Manual-Files-and-Export]].

**Let an agent draw.** Preferences, **Plugins**, Outside agents, then connect a client to `./formpath mcp`. See [[Manual-Assistant-and-Agents]].

## Where docs/MANUAL.md and the app differ

- The manual names some tools by other apps' words. The rail shows **Pin Warp Tool** (the manual says Puppet Warp), **Shape Crafter Tool** (Shape Builder), **Fill Regions Bucket** and **Fill Regions Selection Tool** (Live Paint Bucket and Live Paint Selection), **Glyph Touch Tool** and **Interlace Tool**. The Object menu's submenu is **Fill Regions**.
- The manual's Agents section says to turn on "Allow agents" in Preferences, Plugins. The control there is **Outside agents (MCP)** with three choices, Ask each time, Allowed and Blocked, in the Outside Agents group.
