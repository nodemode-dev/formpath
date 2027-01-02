# Changelog

Versions follow `v*.*.*` with dots. Dates are UTC.

## 0.81.0 · 2027-01-02

Guides move over objects, a new New Document window, type settings in Properties and a new Gradient panel, on formvector 0.10.0.

- **A ruler guide moves where you press it, also over an object.** Before, the object under it moved. The handles of the selection still come first, and a click on a guide selects the object under it.
- **One click of the Eyedropper takes the color of a picture.** Before, only a press and drag did, and a click emptied the fill of the selection.
- **New Document** has presets by use (Mobile, Web, Print, Film & Video, Art & Illustration, Branding, Social), your recent settings, and presets you save. It also sets orientation, bleed, Background Contents and the resolution of raster effects, and a double-click on a preset creates the document at once.
- **Properties shows type settings** while type is selected or being typed: font, style, size, leading, kerning, tracking, alignment and Hyphenate, with a button to the whole Character or Paragraph panel.
- **The Gradient panel is laid out anew,** with Fill and Stroke, presets, a hex field and Edit Gradient. A click on the ramp applies a gradient where there is none.
- **The color menu in the options bar has a Gradient tab** when the fill or the stroke is a gradient.
- **An eyedropper beside the color of a gradient stop** takes a color from anywhere in the window.
- The Swatches and Color menus in the options bar have even margins.
- The new texts are translated into all 25 languages.

## 0.80.0 · 2027-01-01

Strokes and fills work on groups, on formvector 0.9.1.

- **The Stroke options work on a group.** Weight, Cap, Corner, Align Stroke, Dashed Line, Arrowheads and Profile change the group's own stroke, or the strokes inside it when it has none, and every panel shows what they change. Before, a value went back at once and the buttons did nothing. The same for the fill, Swap, and a targeted layer.
- **A group's own stroke and fill are drawn on type too,** along the outlines of the letters, and in SVG, PDF and EPS files. Before, a group of text looked as if it had none. A document that holds such a group shows it now: a white fill on a group covers the color of the text in it, and the eye in Appearance turns it off.
- Selecting a group shows the colors of what is in it, and choosing a Profile for a group no longer adds a black stroke to it.
- For type, the stroke options it cannot take (all but weight and color) are dimmed.
- **Number fields in the panels follow the arrow keys,** in Stroke, Properties and the others. Before, the object changed while the field kept its old number, and leaving the field could bring the old value back.
- **The Blob Brush has the options of the Vector Brush:** Preset, Brush Style, New Style, Steadying, Smoothing, Taper, Auto Close, Auto Fill and Snap, with settings of its own. It starts as it always painted.
- **A fill reaches the middle of its lines.** The Fill tool no longer leaves a gap when line and fill are stretched or the line is made thinner. It also fills a shape that runs over the edge of the artboard.
- **A stroke with width points keeps its Cap and Corner.** Before, every cap became flat and every corner narrow.
- A line painted by the Blob Brush and the fill inside it are selected together.
- The Handles option of Direct Selection is translated into all 25 languages.

## 0.79.0 · 2026-12-26

Draw barcodes, outlines and block shadows, and pass artwork to the other Form apps and back.

- **Object > Barcode** draws a QR Code, EAN-13, EAN-8, UPC-A or Code 128 as paths, with its clear margin. The check digit is worked out, or checked when you type it. Select a code and choose Barcode again to change it.
- **Object > Path > Contour** draws stepped outlines around closed shapes and type, or inside them. **Block Shadow** puts one solid shape behind them, as a cutter or a press can take it. Both make ordinary paths that do not follow later changes to the shape.
- **File > Send To** sends the selection or the artboard to another Form app on the same computer: FormVis can edit it as a vector artwork layer, FormDesign as artwork on its page. Both apps must be running a version that has Send To; an installed one that is closed opens first. Nothing leaves your computer.
- What another Form app sends waits in a notice with **Open**, **Place** and **Decline**. **Send Back** returns art to the app it came from, and **Replace Original** puts what comes back in the original's place in one undo step.
- `.cdr` and `.cmx` drawings open with each page as an artboard, or are placed as a group. formpath offers to install the separate program that reads them with the first such file. There is one for macOS, for Windows and for Linux on 64-bit Intel or AMD, and formpath says so when there is none for your computer. In testing it opened files up to version 15 of the format; newer ones are untested. formpath does not write these formats.
- Gradient meshes are smooth at every zoom and in SVG, where they were written as coarse squares. Add Mesh Line works anywhere on a large mesh.
- SVG: gradients that mirror or repeat are read. They came in as plain ones.
- The Gradient tool works on strokes, also over a freeform fill, and reaches into groups. A radial gradient's Aspect shows on the canvas.
- Editing a global swatch reaches type, masks, symbols and patterns. Deleting one keeps its tints.
- Interlace weaves at once where objects cross more than once, Smooth reaches every corner of a closed path, and the Effect Gallery looks the same at every zoom and export size.
- Locking an object deselects it.
- DWG export keeps line weights. With Scale lineweights off, a 3 pt line came back as 0.71 pt.
- Dialogs with a Preview box, such as Offset Path and Simplify, no longer darken and blur the drawing they preview.
- AI agents have two more tools, `form_apps` and `send_to_app`, 95 in all. An outside agent asks before each send.
- formvector 0.8.0, from 0.6.1, and formlink 0.1.0, the family's library for Send To.
- Not verified: macOS, Windows, Android, and an installed package.

## 0.78.2 · 2026-12-25

A fix release: saving, copying, undo and what goes through SVG, PDF, EPS and DWG. formvector 0.8.0, from 0.6.1.

- Documents with Vector Brush strokes save into the library, package and reopen. Before, each of these stopped with a message about an unknown kind of object.
- Placing the same formpath SVG or EPS twice gives two separate objects. Before, they shared their ids: an edit could reach the wrong copy and the document could not be saved into the library. Documents that already have the fault are repaired when they open.
- Art pasted into another document brings the pictures inside symbols and masks, the patterns of type and custom styles along. Before, they were missing and the new document could not be saved into the library.
- Undo after typing in two texts takes back only the last one. Before, it emptied both.
- Type in several colours keeps them all in Create Outlines, in 3D effects and when it is exported as outlines (SVG, EPS, PDF, .ai, DXF and DWG). Before, all of it took the first colour.
- Export for Screens, Asset Export and an EPS of every artboard write one file for each, also when names repeat, and a new artboard never gets a name that is taken. Before, files were missing from the unpacked ZIP.
- Simplify keeps arcs curved and corners sharp. Before, an arc of two anchors became a straight line and a rectangle a blob. Outline Stroke and Offset Path keep small round shapes in place.
- The Inside drawing mode (Shift+D) draws inside the selected shape. Before, new art landed beside it.
- Object > Path > **Clean Up** removes stray points, unpainted objects and empty text in one undo step and says how many. Clipping paths, guides, objects a variable or an export asset names, and hidden or locked objects stay. Before, it did nothing, for agents as well.
- A Repeat Grid scales its gaps and turns in place, and a copied Interlace keeps its weave. Before, the gaps kept their size, a rotated grid jumped away and the copy was plain.
- Opening an SVG: icons that set their paint on the svg element open as strokes, not as black shapes; numbers written without a space before a minus sign or a point no longer lose the shape; stylesheets apply by class, id, element and combined selectors in CSS order; dash offsets, oval radial gradients and off-centre highlights come in.
- An exported SVG leaves out template layers and layers with Print off, as PDF, EPS and picture exports do, and with type as outlines the type inside symbols is outlined too.
- Strokes aligned outside or inside come back from a PDF or EPS with their width and alignment, also from files made before. An outside stroke no longer adds an invisible object 20,000 pt wide.
- A DWG keeps the weight of every line, also when Scale lineweights is off.

## 0.78.1 · 2026-12-26

Fixes in the shared drawing tools: formvector 0.6.1.

- **The Blob Brush, Pencil and Paintbrush no longer shoot lines across the artboard** while you draw or when you let go.
- **The Pencil starts where you press.** It could jump to the edge or the middle of another object, and pink guides stood on the artboard while the line was drawn.
- **The turning point stays where it is** while you rotate, size or slant, and with Undo and Redo. It moved a little with every turn, so the next one went round another place.
- Rotate and Shear in Properties go round the turning point when you have moved it.
- Not verified: a pen tablet, macOS, Windows, and an installed package.

## 0.78.0 · 2026-12-25

formpath has the same vector tools as FormMorpheus's Vector Studio again: formvector 0.6.0, from 0.3.4.

- **Brushes of your own, for every document.** The Paintbrush's option bar has **New Brush** and **Brush Options**, with a picture of the brush that follows every setting. **Keep in My Brushes** puts one in the Brush list of every document.
- The Vector Brush's option bar has **New Style**, which can make a stamp of the selected artwork. **Keep in My Styles** keeps a style for every document.
- Brush files saved here open in FormMorpheus, and the other way round. A Vector Brush stroke can be made into a brush too.
- **A line and the fill inside it are selected and moved together.** The Selection tool took only the one you clicked. Direct Selection and Group Selection still pick one part; double-click a fill to take all the lines round it.
- **Fill** gives a Pencil, Paintbrush or Pen line that runs all round the area the colour itself, so it is one object. **Close Gap** finds the ends of those lines too, **Fill gaps** closes what looks small on the screen on a large artboard as well, and the tool says so when no fill colour is chosen.
- **Brush Style** on the Vector Brush has the built-in styles from the start: Tapered, Rough, Calligraphic, Dashed, Zigzag, Wavy, Dots along, Stars, Hearts, Leaves, Diamonds, Flowers, Drops and Mixed shapes. Before, it held only Plain until you made a style in the Style Palette.
- **Brush** on the Paintbrush says Basic when no brush is chosen. The box was empty.
- The Pencil, Paintbrush, Blob Brush and Vector Brush show the line as it will be while you draw it, with a ring of its width at the pointer. The Eraser and the Stroke Eraser erase while you drag, and the Eraser cuts brush strokes too.
- A small box shows where a line will join another one. One **Snap** setting serves the Vector Brush, Pencil, Paintbrush and both erasers. It starts at Low and takes the place of the Vector Brush's Snap reach.
- **Select by** Freehand on Selection and Direct Selection: draw a loop round what you want. **Include Intersection** also picks what the loop touches.
- The right-click menu ends with **Clear**, which deletes the selection.
- Clicks on a clipping mask pick what is drawn there, and a line wider than 80 pt is picked out to its edge.
- Not verified: a pen tablet, macOS, Windows, and an installed package.

## 0.77.1 · 2026-12-23

- Right-clicking the window no longer opens the browser's menu (Back, Refresh, Save as, Print) in the places that still had it: sliders, checkboxes, colour swatches, Chat messages with nothing selected, and anywhere with Shift held. Text fields and the terminal keep Cut, Copy and Paste, selected text in Chat keeps Copy, and formpath's own right-click menus work as before.

## 0.77.0 · 2026-12-21

- An AI agent can list formpath's tools while its window is closed: `formpath-engine run mcp`, or `./formpath run mcp` from a source copy. A tool that needs the window opens formpath. `run mcp --check` prints one line that says it works. The older `mcp` still works.
- Menus work from the keyboard: Alt goes to the menu bar, Alt with a letter opens a menu, the arrow keys move, Enter chooses and Escape closes. Right-click menus take the same keys.
- Preferences: drag either of the two joined panels, move through the sections with the arrow keys, and press Ctrl+comma (Cmd+comma on a Mac) to close it again. The gear that opens it is now the last button in the title bar.
- The agent dock's tour shows once, the first time you open the dock, and stays away after restarts and updates. Preferences, Plugins has **Show agent dock tour again**.
- All 26 themes of the Form apps, with five new ones: Graphite, Dusk, Fjord, Aurora and Cocoa. formpath's own looks follow under More looks.
- Home: open documents are listed in the side panel, recent files come before the demos, and Help and Preferences are at the foot. Double-click the panel's edge to reset its width.
- Preferences shows the last four characters of a saved key, and showing them no longer asks your system's password store.
- Windows: two ways a start could hang are closed. The engine no longer asks the system information service (WMI), which may never answer, and nothing it loads or starts can wait on the pipe to its window, which stopped FormWav on one PC. Neither was reported for formpath. The engine is installed as a folder that does not unpack itself at every start.
- Not verified: the Windows changes on a real Windows PC, macOS, and an installed package.

## 0.76.0 · 2026-12-20

- **Canvas Only**, a new workspace: every panel on the thin icon rail, each opening as a popup, no Properties column and no rulers, and the dock's column given to the canvas. Tab then hides the rail and the tools too. Window, **Workspace** lists the workspaces with **Save Workspace...** and Reset Workspace.
- **Style Palette** (Window > Style Palette, Alt+Ctrl+Y, in the Stroke group): brush, stamp and pattern styles as thumbnails. A click on a kind under New Style makes a style and gives it to the selection; Apply to Stroke, Apply to Fill and Remove from Fill choose where. Stamp styles have the settings of Moho's Stroke Brushes: Size variation and its scale, Angle jitter and drift, Hue and Brightness drift, Pressure sets opacity, Merge overlaps, One shape per stamp, Random order and a Mixed shapes kind. A stamp style on a fill covers the shape with stamps. The Linked Palette keeps the swatches.
- Properties, Transform and Stroke are the shared vector library's panels, the same ones FormMorpheus's Vector Studio has.
- Every menu and dialog in the window's language: the Effect menu's items, the Keyboard Shortcuts list, the Warp styles, the perspective grid planes, UPPERCASE and lowercase, the print preview's label and the New dialog's preset names were in English in every language.
- A registered panel's labels keep one line in every language, and the Layers panel's clipping mask button works on a sublayer.
- formvector 0.3.4.

## 0.75.1 · 2026-12-20

- Menus and lists open above the panel they come from. In a panel opened from the icon column, the Character panel's font list, the Appearance panel's effect menu and the lists in Stroke, Graphic Styles and the swatch libraries opened under the panel and could not be used.

## 0.75.0 · 2026-12-20

FormPath and FormMorpheus now share one vector UI and the same vector tools, and every string of the interface is translated in all 25 languages.

### Added
- Fill Tool (Shift+Y): click a closed area between lines to paint it, or Shift-drag a lasso to fill every closed area in it. Close Gap Tool (Shift+U) draws an invisible line across a wider opening so Fill can close it.
- Stroke Eraser Tool (Shift+Z, in the Eraser slot) cuts brush strokes and fills along the drag; Erase chooses what is cut.
- Brush Strokes panel (Window > Brush Strokes, Alt+Ctrl+K): smooth, thicken, thin, weld, split and merge brush strokes, and turn them into paths and back.
- Snap reach on the Vector Brush joins a new stroke's ends to nearby strokes; Falloff on Direct Selection lets nearby points follow the ones you drag.
- The tool rail floats into a panel and docks back (drag its grip, right-click it, or Window > Float Tools), and when it holds more tools than fit it scrolls with a hint that more are below.

### Changed
- The rail, options bar, canvas, text editor, Color, Swatches, Gradient, libraries, Pattern Options, Layers panel, dialogs and Color Picker come from formvector 0.3.2, the library FormPath and FormMorpheus share, and look and work as before.
- Shortcuts are written the same way everywhere, in menus, tooltips, the command search, Keyboard Shortcuts and the tool flyouts: Ctrl, Alt, Shift in the app's language (Strg+Umschalt+Z in German), and as symbols on a Mac (⇧⌘Z).
- Brush strokes are their own kind of object; documents from 0.74.0 open with their brush strokes as before.
- The Linked Palette shows what it does under its controls.

### Fixed
- Every export (SVG, PDF, .ai, EPS, DXF, DWG, separations, GIF, PNG-8, BMP, PSD) writes brush strokes and styled lines as the shapes they draw.
- Counted and composed messages, history step names, object kinds and the W and H labels are translated, where English or an English plural ending showed before; 162 rows every language was missing are filled in.
- The size readouts on the canvas use the same letters as the W and H fields in every language (B and H in German, Ш and В in Russian).
- Segment labels in a panel opened from the icon column and in the Fill and Stroke menu stay on one line, so Gradients no longer wraps in Japanese.
- A button's tooltip shows the command name before its shortcut in every language.
- Menu names stay on one line in every language; menus that do not fit move into a More menu, and the window title shrinks or hides instead of covering them.
- Panel labels no longer run into their sliders and fields in long languages such as Russian.
- A dimmed tool's hint is translated whole, with the kinds of object it works on.
- The DWG reader's error messages are translated, and Italian Extra large reads Molto grande.

## 0.74.0 · 2026-12-19

Three tools from FormMorpheus, and the vector engine and tools now come from formvector, the library FormPath and FormMorpheus share, so both apps get the same tools from now on.

### Added
- Magnet Tool (Shift+K, in the Warp slot): press and drag to pull every point inside the circle, most at the centre and none at the edge, with its handles. It never adds points, unlike Bloat and the other warp tools. [ and ], an Alt-drag or the Radius field change the radius, and each drag is one undo step.
- Vector Brush Tool (Shift+F, in the Paintbrush slot): a brush stroke that stays a stroke. Its width follows the pen (or the mouse's speed), the ends taper, and Smooth or Rope steadies the line. Move, scale or turn it with any tool and it stays a stroke; Convert to Path in the options bar, or Draw as Paths, turns it into one smooth closed path.
- Linked Palette (Window > Linked Palette, Alt+Ctrl+L, a tab in the Color group): Palette from Selection makes a palette of global swatches from the selection's colours and links the objects to it. Editing an entry repaints everything linked to it, Select Linked picks them, and Delete Entry lets them keep their colour or move to another entry. Custom Styles in the same panel keep brush profiles, stamps and tiles in the document.

### Changed
- The document engine, the tools, their icons, settings and strings are formvector 0.1.0, fetched from formai-binaries and checked by its SHA-256 when FormPath is built. Every existing tool, name, icon, setting and shortcut is the same as in 0.73.0.

## 0.73.0 · 2026-12-16

Default colour profiles for every document, faster opening of PDF and .ai files, and preferences that stay put in the desktop app.

### Added
- Preferences > File Handling > Color Management: default RGB and CMYK working spaces, rendering intent and black point compensation. New documents, and files you open without colour settings of their own, start with them, so you no longer set the profile again for each file (issue #41).
- When an opened PDF or .ai carries its own CMYK profile, you choose whether the file's profile or your CMYK working space is used. The file's own stays the default.

### Improved
- Opening a PDF or .ai reads the whole file fewer times, and a profile inside it is looked for and loaded once. Large .ai files open noticeably sooner (issue #41).

### Fixed
- The desktop app forgot your preferences, theme and last session at each start. They are now kept in FormPath's settings folder and are in place before the window first draws.

## 0.72.0 · 2026-12-15

FormPath comes to Android, works with the family's language model providers and your own, adds OpenCode and Ollama to the agent dock, draws its own titlebar on Linux and Windows, and the installed app now has a working MCP server. Checked on Linux: the window's type check and build, the engine and its tests, the MCP server over stdio, the Android engine started on a computer, and the desktop shell's `cargo check`. The Android app, the titlebar on real Linux and Windows desktops, and the macOS menu bar were not tried.

### Added
- FormPath for Android 14 and newer (64-bit Arm): the same window and engine in an Android app, with the desktop layout on a wide window with a mouse, touch-sized controls on tablets and one column on phones. Every menu stays in the menu row, which scrolls sideways when narrow. `.fpth`, SVG, EPS, AI and DXF files open from other apps; exports and Download Project go through Android's save sheet, and File > Send a Copy shares the document. `setup/build_android` builds the APK.
- On Android, the dock's Termux agents tab lists Claude Code, Codex, OpenCode and Grok Build when Termux has them and starts them there, or shows the two setup steps; the Ollama tab lists an Ollama server's models by its address and sets the Assistant to one.
- Language model providers in Preferences, Plugins: OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama and LM Studio, plus your own OpenAI-compatible services, each with its own key and model list. OpenCode's GPT models use its Responses endpoint and its Claude models its Messages endpoint, chosen for you.
- Use the Assistant in Preferences, Plugins turns the Assistant on or off. It is off for new installs; if you had a model set up, it stays on.
- OpenCode and Ollama in the agent dock, More agents, the Install commands and Preferences, Agent Programs. An OpenCode tab is connected to FormPath's tools; an Ollama tab runs the model chosen for Ollama. `./formpath agents install` also sets up OpenCode.
- An Assistant tab in the agent dock, with the provider and model in use.
- The installed app answers `formpath-engine mcp`: an MCP server on stdio that finds the running window by itself.
- Linux: View > Use the Desktop's Titlebar.

### Changed
- On Linux and Windows FormPath draws its own titlebar from the start: icon, menus, the title, minimise, maximise and close, with drag, double-click and resize edges. With Use the Desktop's Titlebar on Linux, the menus sit in a row under the desktop's titlebar.
- On macOS the menus are only in the menu bar at the top of the screen. Custom Title Bar and Menus in Window are gone.
- Grok is shown as Grok Build.
- Your earlier language model address and key move into the new provider list the first time FormPath starts.

### Security
- Keys are kept in the system keychain; where there is none, in an encrypted file only you can read, whose key is stored apart from it (on Android, protected by the Android Keystore). A key that was stored in plain text is sealed on first start and the plain copy removed. A key store that cannot be opened is reported, never treated as empty.

## 0.71.1 · 2026-12-11

Fixes the three reports in issue #37, a Claude Code tab that lost formpath's tools after Restart this tab, and the language tool's list of strings, and the home screen's demo cards show the real demos. Tried in Chrome on Linux, also with the CPU slowed 4x; the desktop app on Windows, macOS and Linux was not tried.

### Changed
- The demo cards on the home screen show pictures of the real demo documents instead of sketches: on white artboards in a light theme and on black artboards in a dark one, switching with the theme. `./formpath thumbs` makes the pictures again after a demo changes.

### Fixed
- The contextual task bar no longer covers open menus: it now sits under the Effect menu, context menus and every other menu, as it was meant to.
- The Stroke popover from the control bar has space around its controls.
- Right-clicking a file on the home screen opens a menu with Open, Remove from Recent and Delete from Library..., instead of the web view's Back, Forward, Stop and Reload. A right-click that no formpath menu handles no longer shows that menu anywhere, so Reload can no longer throw away your work; text fields, the terminal and Chat keep their copy and paste menu.
- Restart this tab on a Claude Code tab starts it with formpath's tools again. Before, a restarted tab could start without them, or not start, once Claude Code had used a tool.
- `./formpath i18n extract` finds the shared dock's sentences and the other strings it missed, and `./formpath i18n check` fails when the list of strings is behind the code. 162 strings that were never offered for translation now are; until they are translated they show in English, as they did before.

## 0.71.0 · 2026-12-11

FormPath joins the Form family's suite release: Grok as a fifth agent, Install buttons, safer program starts on Windows, the family themes and an interface size. Tried in Chromium on Linux; Windows, macOS, a Wayland desktop and real installs of the five agent programs were not tried.

### Added
- Grok (xAI's `grok` program, Grok Build) is the fifth agent program beside Claude Code, Codex, Cursor and Antigravity: a Grok tab in the dock, connected to formpath's tools, and a Grok field in Preferences, Plugins, Agent Programs.
- Install buttons: a program that is not on this computer gets an Install button in the dock's More agents menu (and Claude Code's note); one click runs its maker's installer in a dock tab with the command shown, and the program opens there when it is done. The command search also has Install Claude Code, Codex, Cursor, Antigravity and Grok.
- The dock opens on Claude Code when it is installed and Chat was not the last tab shown.
- Themes: 26 in all, 13 of them light. New: FORM-DARK, Paper, Mist, Sage and Blossom. New people start on FORM-DARK with FormPath's orange `#ff8a4c`; if you saved a theme and accent, you keep them and can switch at any time.
- Text on the accent colour (primary buttons, highlighted menu rows, labels) turns black or white by contrast, so it stays readable with any accent.
- Interface Size in Preferences, Interface: 75, 90, 100, 110, 125 or 150%, or any size from 50 to 200%. View, Interface Size has Zoom In, Zoom Out and Actual Size. The desktop app uses the window's page zoom, so text stays sharp. Ctrl/Cmd `=`, `-` and `0` stay the canvas zoom.
- Linux AppImage: FormPath adds itself to your applications menu, with its icon, the first time it starts. A notice offers to remove it, and Preferences, General has "Add to the applications menu (AppImage)" to turn it off at any time.

### Changed
- AMOLED Black is now true black on every background, panel and field.
- Chat sends your message to Claude Code on standard input, never on its command line.
- The shared agent finder is 1.2.0 and the shared dock is 2.3.1.

### Fixed
- Windows: Claude Code no longer refuses to start when the command interpreter would change its words. Its instructions go in a private file, paths with spaces take their short names, and a first message that could not be passed is typed into the tab when it is ready. `./formpath claude` passes its server list in a private file.
- Windows: the shell tab starts your shell (COMSPEC, else PowerShell, else cmd.exe) even when COMSPEC points nowhere.
- Windows: the installer stops a running FormPath engine before it replaces or removes it, so an update no longer stops on a file in use.
- Linux AppImage no longer crashes at start on Wayland desktops; it uses the system's Wayland libraries when present; FORMPATH_BUNDLED_WAYLAND=1 keeps the AppImage's own copies; deb, rpm and Flatpak are not affected.
- Cursor's install command on Windows is its PowerShell line.
- "AMOLED Black" is translated in every language.
- The README's code sizes match the code again.

## 0.70.0 · 2026-12-09

Brings formpath's MCP server and window up to the form family's agent security standard. Tried in Chromium on macOS.

### Changed
- Outside agents need the agent key formpath writes to `mcp-agent.key` in its data folder each time it starts; `./formpath mcp` and `./formpath cli` send it. Without it `/mcp` answers 403.
- Every `/api/` route needs the window key except health, version and the window claim. Running from source, `./formpath boot` prints the window address with a one-time claim code; open that address. Images in the Chat dock load through short-lived signed addresses.
- The window asks about each agent call: Deny, Allow once, or Always allow this tool until formpath restarts, for any outside agent. The question names the agent, the tool and every argument. The Allowed setting no longer lets calls through without a question.
- Writing or replacing a file, a path outside the Agent folder, Exports and the folders you grant, menu commands, actions, links, variables and calls with a password are asked every time.
- Agent file paths are taken exactly as given; `~`, `..`, a scheme and spaces around a path are refused. formpath reads and writes agent files without following links, refuses files with a second name, and keeps no file path an agent gave: `place_image` embeds, agents cannot relink, imported data sets take `asset:` images instead of paths or web addresses, and an actions batch or a data set export over a folder is left to the person in the window.
- Blocked in Preferences is now kept by the engine too: agent calls are refused at once, without a question.
- Every MCP tool has a title and all four behaviour hints, and a call with an unknown argument or a wrong type gets an error that says what the tool takes.

## 0.69.0 · 2026-12-09

The last of five releases for issue 31: the system Save dialog, Outline Stroke to separate paths, and an Expand window. Tried in Chromium on Linux; the desktop Save dialog was not tried on a desktop build.

### New
- Save As, the first Save of a new document, Export, Export for Screens, Asset Export and Download Project open the system Save dialog, so you choose the folder and the name. Later Saves write to the same file. Where no Save dialog is available, formpath saves as before.
- Object > Path > Outline Stroke to Separate Pieces and Outline Stroke to Separate Edges: Outline Stroke can make separate paths instead of one compound path. Pieces keeps each shape with its holes; Edges makes every outline its own path.
- Object > Expand opens a window: choose Object, Fill and Stroke, how outlined strokes come out, and whether gradients expand to a number of objects or to a gradient mesh. One Undo reverts it.

## 0.68.0 · 2026-12-09

The fourth of five releases for issue 31: a new Extrude & Bevel window with Map Art, and a redesigned 3D and Materials panel. Tried in Chromium on Linux.

### New
- Extrude & Bevel, Revolve and Rotate open a window built for 3D: drag the cube to turn the object, or use the position presets and the X, Y, Z and Perspective controls; set depth, cap, bevel and surface; More Options holds lighting and shadow. The object updates live while Preview is on.
- Map Art: put a symbol on each surface of a 3D object, step through the surfaces, scale and move the artwork, Scale to Fit, Clear and Clear All, and Shade Artwork. Open it from the Extrude & Bevel window or the 3D and Materials panel.
- The 3D and Materials panel has Object, Materials and Lighting tabs, the 3D type as icons, and sections you can fold.

## 0.67.0 · 2026-12-09

The third of five releases for issue 31: a stroke menu, a colour menu with grid and list views, and a control bar. Tried in Chromium on Linux.

### New
- Click the Stroke name in Properties or Appearance to open every stroke option in a menu beside it: weight, cap, corner, alignment, dashes, arrowheads and profile. Before, Appearance only asked for a weight and Properties could not be clicked.
- Click a Fill or Stroke chip in Properties or Appearance to open a colour menu with your swatches and a colour mixer, instead of the big picker.
- Swatches can be shown as a grid or as a list with names, in the Swatches panel and in the colour menu.
- Control bar: Fill, Stroke with its menu and weight, and Opacity at the start of the tool options row. Essentials Classic turns it on; Window > Control Bar switches it in any workspace.

## 0.66.0 · 2026-12-09

The second of five releases for issue 31: workspaces that change the whole layout, an icon column for panels, a redesigned right column and a Libraries panel. Tried in Chromium on Linux.

### New
- Essentials has a new right side: Properties, Layers and Libraries as tabs in one column on the far right, and an icon column beside it with every other panel as an icon, grouped by kind. Click an icon to open its panel beside the column.
- Workspaces change the whole layout, not only the right column: which panels are open, which are icons, the properties column, and one or two columns of tools. Essentials Classic brings back the open panels and the two-column toolbar.
- Customize any workspace: drag a panel group onto the icon column to collapse it there, drag an icon onto a column to open it there, or right-click an icon. Each workspace remembers your changes; Reset Workspace puts it back. New Workspace saves your layout under a name.
- The panel column still collapses to icons from the arrow in its first header, now with one icon per panel, grouped.
- Libraries panel: keep colours, graphics, text styles, brushes and symbols in named libraries that work in every document. Add from the selection with the buttons at the top; click an item to use it.
- Window > Two-Column Toolbar, and a chevron at the top of the toolbar, switch between one and two columns of tools.

## 0.65.0 · 2026-12-09

The first of five releases for issue 31: the eleven bugs, and a box mode for the Shape Crafter. Tried in Chromium on Linux with the cases from the issue's videos and images.

### Fixed
- Direct Selection: an anchor you drag snaps to the other anchors of its own path and shows the alignment guides.
- Star: holding Alt keeps opposite arms on straight lines.
- Scaling a selection with no width or height no longer blows the stroke up to millions of points when Scale Strokes is on.
- Artboard tool: a moved artboard snaps its edges and center to other artboards and objects; Shift keeps the move on one axis.
- Pen: the alignment guide to earlier points of the same path shows while you hover, and the click lands on it.
- The resize cursors over selection handles are double arrows on every system.
- Shape Crafter: a merge across an isometric grid makes one clean shape. Before, a line could be left inside the shape that had to be removed by hand.
- Gradient tool: the gradient bar has handles. Drag the ends to move them, drag the colour stops and midpoints under the bar, click under the bar to add a stop, drag a stop away to remove it.
- Eyedropper: the icon and cursor are a pipette. A click on an empty spot, or a press on the canvas dragged anywhere in the window, takes the colour shown under the pointer, from the artwork, images or the interface; a chip shows the colour while you move.
- Selection tool: drag the pivot point to set the center of rotation; Alt-scaling uses it too, and double-click centers it again. The Rotate, Reflect, Scale and Shear tools and the reference point in Properties share the same pivot.
- Shape Crafter: Alt-dragging the area between two nested shapes removes it and leaves one shape with a hole, filled or not.

### New
- Shape Crafter: Shift-drag a box to merge every region it touches; Alt+Shift-drag a box to remove them.

## 0.64.3 · 2026-12-08

A fix release for issue 29: merged shapes made with the Shape Crafter stay visible and editable, and the tool gets the Shape Builder options. Tried in Chromium on Linux with the hexagon grid from the issue, a square grid, overlapping filled shapes and lines over a filled background.

### Fixed
- Shape Crafter: a merged shape no longer goes dead. Before, a merge with the fill set to None, or one that left a hole (a ring), broke the area it covered: hover showed nothing there and every drag said "Nothing merged".
- Shape Crafter: hovering anywhere inside a merged shape highlights the whole shape again, so you can add to it, join it to another, click it to re-color it, or Alt-click it to remove it.
- Shape Crafter: a click inside a merged shape no longer leaves a copy on top of it.

### New
- Shape Crafter options in the tool bar: Gap Detection with Gap Length (Small, Medium, Large or Custom), Consider Open Filled Path as Closed, In Merge Mode Clicking Stroke Splits the Path, Pick Color From (Color Swatches or Artwork), Selection (Freeform or Straight Line), Highlight Fill, and Highlight Stroke When Editable with its color.
- Shape Crafter: Show Merged Shapes tints the merged shapes in the selection, so you can see them even with no fill.
- Shape Crafter: Alt-click on a line piece removes that piece; with the split option on, a click on a line piece makes it a path of its own.

## 0.64.2 · 2026-12-07

A fix release for issue 27: the Shape Crafter keeps the selection, so you can merge again and again. Tried in Chromium on Linux on a grid of loose lines, the same grid grouped, three overlapping filled shapes, and lines over a filled background.

### Fixed
- Shape Crafter: after merging regions of crossing lines, the lines stay selected along with the new shape. Before, only the new shape stayed selected, so the next drag said "Nothing merged" until you selected everything again.
- Shape Crafter: a merged shape can be merged again. Dragging from it into the regions next to it makes one larger shape, and dragging through two merged shapes joins them. Alt-dragging through a merged shape removes it.
- Shape Crafter: on overlapping filled shapes, the pieces left after a merge are no longer put in a group. Each piece stays selected and can be merged on the next drag. Before, the next drag merged the whole group into one shape.
- Shape Crafter: the highlight after a merge outlines the regions the next drag will pick, and the highlight from before the drag no longer stays on screen.

## 0.64.1 · 2026-12-06

A fix release for issue 25: Shape Crafter on lines, and smart guides while copying. Type-checked and the existing test suite passes; not yet tried in the app window on any system.

### Fixed
- Shape Crafter: dragging across the regions of crossing lines now merges them. Before, the regions lit up while dragging and nothing happened on release. The merged area becomes one closed shape with the current fill and the lines' stroke, and the lines inside it are removed.
- Shape Crafter: Alt-dragging across the regions of crossing lines removes the line pieces around those regions, including the outer edge. A piece that also borders a region you keep stays, so that region stays closed. The pieces that will go are drawn in red while you drag.
- Shape Crafter: when a stroke changes nothing, a note says why instead of nothing happening.
- Smart guides: Alt-dragging a copy shows alignment guides and the spacing measure against the original. Before, the original was ignored while copying.
- Smart guides: equal spacing snaps for lines and other very thin objects, with the gap measures shown. Before, it never snapped for them.

## 0.64.0 · 2026-11-30

Menus that are taller than the room under the menu bar. Tried in Chromium on Linux; nothing in this release has run on real Windows or macOS.

- A menu bar menu opens just under its name and never covers the menu bar. It is at most three quarters of the window tall, and the rest of it scrolls. Before, a long menu in a short window was moved up to the top of the window, over File, Edit and the rest of the bar.
- Submenus open beside their row and stay under the menu bar, with the same height limit.
- A menu that is cut off fades out at its bottom and shows a small down arrow while there are more items below. Both go away at the last item and come back when you scroll up. A menu that fits shows nothing.
- The canvas menu, the layer menu, the panel menus and the other menus that open where you click still open at the pointer, but no longer cover the menu bar, take the same height limit and show the same hint.
- Not in this release: the toolbar's tool flyouts are unchanged, so a very long list of hidden tools in a short window can still reach the top of the window. The three demos are not rebuilt and still say 0.59.0, because their build stops on the text shaping library.

## 0.63.0 · 2026-11-26

What 0.62.0 listed as not in the release under issue 17, and the small things found on the way. Tried in a Chromium window on Linux, on public PDFs and PDFs made here, against the browser's own drawing of the same text, and for the Windows launchers under Wine; nothing in this release has run on real Windows or macOS, and no real input method was used.

- Vertical type: Arabic, Hebrew, Devanagari and the other scripts that run sideways are joined, turned a quarter and set in reading order down the column. They were unjoined and reversed before. Chinese, Japanese and Korean columns are unchanged.
- Right-to-left paragraphs: list numbers sit on the right, tab stops count from the right edge and indents land on the mirrored sides.
- Letters the chosen font lacks are taken from a font that has them and arrive already joined, so Urdu set in a font with only Arabic reads as Urdu.
- An Arabic word with one letter in another colour or weight stays joined and is not split across lines.
- Arrow keys move the way they point on type on a path and at the ends of lines that mix directions, where the caret could jump back or get stuck. A path too short for its text keeps the beginning of the text.
- If the shaping engine fails to load, it is tried again by itself with the next such text.
- Opening a PDF: a line written one letter at a time opens as one line of type, as a browser's print to PDF writes it. A line whose words are in different fonts is still one object per font.
- Opening a PDF: Chinese, Japanese and Korean type that has no font in the file and no table of characters is read by its character collection, using Adobe's public mapping files, where it was left out before.
- Agents exporting through the MCP tools are told which fonts were replaced or outlined and which characters no font draws.
- The export notes about a missing font, a licence that forbids embedding, and characters no installed font has show in your language.
- A first message with line breaks sent to a running Claude Code tab arrives whole.
- Package names the copied fonts whose licence restricts embedding, so you can check the licence before passing the package on. No font is left out.
- Exporting a PDF: a font whose licence forbids subsetting or allows only bitmap embedding is drawn as shapes, with the licence note, instead of being embedded as a subset.
- Windows: `formpath.bat` and `setup\python.bat` run when an argument opens a quote without closing it, and pass it on as typed.
- New part, listed in NOTICE.md: Adobe's CID to Unicode mapping files for the Chinese, Japanese and Korean collections (BSD-3-Clause), read only when a PDF needs them.
- Not in this release: the terminal panel can still take the caret from a field after a slow start, and it gives an emoji or a wide sign one cell; both are in the panel's shared files, which are not changed here. Justified Arabic is stretched by its word spaces, not by lengthening letters; the bidirectional data is Unicode 13, so some newer Arabic letters and symbols are ordered as older software orders them; in one PDF reader, text copied from Hebrew with points puts each point on a line of its own; the message after opening a PDF is in English in every language; `.ai` titles and gradient names outside ASCII are written as before, since no file was found that shows how they should be stored.
- The three demos are not rebuilt and still say 0.59.0.

## 0.62.0 · 2026-11-26

The five things 0.61.0 left open under issue 17. Tried in a Chromium window on Linux, on the desktop app under a virtual display on Linux, on public files, and for the Windows parts under Wine; nothing in this release has run on real Windows or macOS, and no real input method has typed into it.

- Arabic, Persian, Urdu, Hebrew, Devanagari, Bengali, Tamil and the other Indian scripts, Thai with marks, Khmer, Myanmar and Tibetan are joined, ligated and reordered, and right-to-left text reads right to left with numbers and brackets in place. When the chosen font does not have the script, an installed font that has it is used. The caret, clicks, selection and the arrow keys follow such text. Text in other scripts sets exactly as before.
- Exporting such text: PDF, SVG, EPS and DXF look like the canvas, and text copied from the PDF comes out in reading order.
- Opening a PDF: unreadable type in one-byte fonts is kept as shapes too. That is how LibreOffice writes Chinese, so a label like the one in issue 17 made that way is drawn, where 0.61.0 left it out. Type whose glyphs carry names that say nothing was shown as wrong characters and is now drawn as shapes. Fonts under a CMap inside the file are read, vertical metrics are followed, and a file's ActualText supplies the characters where it has them.
- Opening a PDF: accented letters named in the file's own encoding are read ("Rozúčtování" lost five of its letters), and Arabic and Hebrew are stored in reading order.
- Double clicking a project, or choosing Open With, opens it in FormPath, also when its name or folder is in Chinese or has spaces. It did nothing before. On Windows and Linux, opening a project while FormPath is running opens it in the running window instead of an error about the engine. A file that is missing or is not a project gives a clear message.
- Windows: `formpath.bat` passes `key=value`, empty and quoted arguments to its commands as typed.
- Windows: a Chat message with several lines, quotes, `%` or Chinese text reaches Claude Code whole, and can no longer start another program.
- Windows: Chinese, Japanese and Korean text in the terminal panel uses the system's font for that language.
- Pressing Escape to close an input method's suggestions no longer closes the panel guide.
- Exporting a PDF: a font whose licence forbids embedding is no longer put into the file. Its type is drawn as shapes in that font, and the export says so.
- Graphic style names in an .ai file show in their own script, and Find Similar Fonts says a font is not installed in your language.
- New parts, all under MIT or Apache-2.0 and listed in NOTICE.md: harfbuzzjs and bidi-js for shaping (loaded only when a document has such text; nothing is fetched from outside the app), and the Tauri single-instance plugin on Windows and Linux.
- Not in this release: vertical type is not shaped; a PDF that places every letter on its own, as a browser's print to PDF does, still opens as one object per letter; the terminal panel can still take the caret from a field after a slow start, and it measures emoji one cell too narrow (both are in the module the Form apps share, and a change note for it is written).
- The three demos are not rebuilt and still say 0.59.0.

## 0.61.0 · 2026-11-26

The rest of issue 17: what 0.60.0 found and left. Tried on public PDFs of the pdf.js test corpus and on PDFs made here with real embedded Chinese fonts, in a Chromium window on Linux; nothing in this release has run on Windows or macOS yet, and no real input method has typed into it.

- Opening a PDF or a PDF-compatible .ai file: type the file gives no characters for is kept as shapes, drawn from the font inside the file, where 0.60.0 left it out and 0.59.1 showed replacement characters. The message after opening says which fonts this happened to. It works for fonts stored the way Chinese, Japanese and Korean fonts usually are (two-byte, Identity encoding); a file with no font inside still has such type left out, and says so.
- Opening an EPS or PostScript file: Chinese, Japanese and Korean type reads as its own characters instead of as accented Latin letters. Type stored as glyph numbers is left out, and the message says so.
- Opening an .ai file: layer, swatch, pattern, symbol and brush names keep their own script, and type in older .ai files reads in the file's own encoding. A file whose type is only on its PDF page opens through that page, and when type cannot be brought in the message after opening says "type" where it said nothing.
- Saving an .ai file: layer, swatch, symbol and artboard names outside English are written whole instead of as question marks.
- Opening a PDF: vertical Japanese and Chinese type starts where the file puts it, more of the older Japanese, Chinese and Korean encodings are read, and a font the file names in Chinese, Japanese or Korean finds the installed font.
- Exporting: type in a font that is not on this computer is exported as real type in Inter, with other fonts for the characters Inter lacks, and a message names the fonts that were replaced. It went into a PDF or an EPS as a picture, stayed as text naming the missing font in an outlined SVG, and was left out of a DXF, without a word.
- Exporting: the page information line of printer's marks and the title of a separations file show Chinese and other non-English text instead of question marks; EPS spot colours named in Chinese or other scripts stay separate inks; fonts with CFF2 outlines (the variable Chinese, Japanese and Korean fonts among them) go into a PDF as real type.
- Fonts: a document that names a font by its Chinese, Japanese or Korean name finds it; font names stored in older encodings read correctly; a character none of the usual fonts has, such as Thai or Devanagari, comes from an installed font that has it instead of an empty box; the font menus of the Character panel and the Type tool can be searched, by a font's names in any language; Find Similar Fonts offers Chinese, Japanese and Korean fonts for one of them and says when a font is not installed.
- Type in a frame: Thai, Lao and Khmer wrap between words; accents, Thai vowel and tone marks and emoji skin tones stay on their letter at a line end and under tracking; closing brackets, small kana and the like no longer start a line and opening brackets no longer end one; English followed by Chinese, Japanese or Korean can wrap between the two; justified Chinese, Japanese and Thai reaches both edges; the caret lands right on empty lines of text with Windows line endings. Text that is only Latin sets exactly as before.
- Shortcuts follow the letter printed on the key, so on French, German and Dvorak keyboards Undo is on the key labelled Z again; Cyrillic, Greek and other non-Latin layouts keep using the key's position. If you learned the old positions on AZERTY or QWERTZ, they have moved.
- macOS: Backspace, Delete and Tab are no longer menu bar shortcuts, so they stay with the text field or the input method you are typing in.
- Check Spelling uses the dictionary of the language FormPath is shown in.
- An object's or layer's own name is no longer translated in the Properties head, the status bar and the Appearance panel.
- Slider number fields read "12,5" and full-width digits, and clearing an option's number field keeps its value.
- DWG drawings from AutoCAD 2000 to 2006 saved on a Chinese, Japanese, Korean, Cyrillic or other non-Western system show their text and layer names; multibyte and `%%nnn` character codes in CAD text show as their characters; a drawing opened through an installed converter keeps such text.
- Zip archives made on Windows, OBJ models and older PSD layer names keep non-English names, and names shortened for a message or a file never end in half a character.
- Agents: `add_text` and `set_text` say which characters no installed font draws, and the drawing skill tells agents to choose a font that matches the language.
- Packaging as a zip no longer fails when many linked images are missing from folders with non-English names.
- This release carries 0.60.0 as well, which was not published on its own.
- Not in this release: Arabic and Hebrew still run left to right and Indic scripts are not shaped; opening a `.fpth` by double click still does nothing (the desktop shell could not be built here); the terminal and chat dock's own findings belong to the module the Form apps share.
- The three demos are not rebuilt and still say 0.59.0.

## 0.60.0 · 2026-11-26

Typing and reading text that is not English: Chinese, Japanese, Korean and other scripts (issue 17). Run in a Chromium window on Linux with composition events sent by a test driver; no real input method on Windows, macOS or Linux has typed into this build yet.

- Type tool: the words you are composing with an input method (Bopomofo, Cangjie, Pinyin, Japanese, Hangul and others) now show at the caret while you type them, in the text's own size. Before, nothing showed until the words were confirmed.
- Type tool: the candidate window follows the caret and the size of the text, also after a click, a zoom or a pan.
- Type tool: the keys an input method is using are left to it. On macOS and Linux the Enter that confirms a word also added a new line, and Backspace, the arrows, Tab and Escape acted on the text as well.
- Type tool: words still being composed are kept when you click elsewhere or change tool. They were thrown away.
- Type tool: choosing a font or a style while editing no longer ends the edit, and the next keys go into the text. Opening the font menu ended it, and the keys that followed switched tools or deleted the object.
- Type tool: Backspace removes a whole emoji (a family, a flag) in one press; a double click selects a word in Chinese, Japanese and accented text; AltGr letters (Polish and others) no longer run Select All or Undo; pasted text that arrives decomposed is joined.
- Opening a PDF or a PDF-compatible .ai file: characters the file gives no Unicode value for are no longer set as replacement characters (the two question marks in a diamond). The message after opening says that characters were left out, and for which font. Their shapes are not drawn yet.
- Opening a PDF: type in fonts that use the older Chinese, Japanese and Korean encodings (Big5, GB, Shift-JIS, EUC, KS) and the UTF-16 ones is read. It came in empty or wrong.
- Opening a PDF: a font named in Chinese, Japanese or Korean is named readably in the message about fonts that are not installed, and layer names in UTF-8 or UTF-16LE are read.
- Names, prompts and number fields: Enter and Escape are left to an input method that is composing, so confirming a word no longer sends the prompt, commits a half-typed name or closes the dialog. Number fields read full-width digits.
- The search in the title bar also finds a command by its name in the language shown.
- A font name cut short in the options bar shows in full when the pointer rests on it.
- A character past the common range (rarer Chinese characters, emoji) is no longer cut in half by Glyph Touch or in a long object name, which showed as a replacement character.
- Libraries of swatches, symbols and brushes named in Chinese, Japanese, Korean, Cyrillic, Greek or Thai no longer replace one another when saved.
- When a font lacks a character, outlines for Traditional Chinese, Hong Kong, Japanese and Korean text use a font of that region first. Type with OpenType features or variable axes no longer shows an empty box for such a character.
- Exported files keep their names. A file named in Chinese was written as `_.pdf` by the desktop app, and a batch of such files could overwrite one another.
- A project that holds half of a split character opens again. It saved and then failed to open.
- The terminal no longer freezes when a program prints bytes that are not UTF-8, and on macOS and Linux a shell started by the app with no language set uses UTF-8.
- Check Spelling no longer marks Chinese, Japanese, Thai or Cyrillic words as misspelt.
- Variables and Graph Data read a CSV or TSV that is not UTF-8 (Big5, Shift-JIS, GBK, UTF-16 as Excel writes them); a DXF with a code page and an SVG that declares another encoding are read in it. They came in as replacement characters.
- Agents on Windows: `./formpath mcp` reads and writes UTF-8, so text in Chinese sent by an outside agent no longer ends the connection or arrives as other characters.
- A PSD layer named with an emoji or a rarer Chinese character keeps its last character.
- Not in this release: Arabic and Hebrew still run left to right, Indic scripts are not shaped, and Thai has no word breaking; type whose font is not installed is still left out of a PDF without a message; shortcuts are still matched by key position, so AZERTY and QWERTZ keep that behaviour.
- The three demos are not rebuilt and still say 0.59.0.

## 0.59.1 · 2026-11-26

- Saving a large drawing works. Save stopped with "Part exceeded maximum size of 1024KB." once the drawing itself, without its images, passed 1024 KB of data, which a few thousand objects do. The limit came from the web framework under the engine, not from FormPath, whose own limit for a drawing is 64 MiB and is now the one that applies. Collecting a project into a package had the same stop and is fixed with it.
- Where a project is saved has not changed in this version: Save writes into the library folder, and an export goes to the exports folder. Choosing a place in the system's own file window is the next change.
- Engine only. The three demos are not rebuilt and still say 0.59.0.

## 0.59.0 · 2026-11-20

Telling FormPath where each agent program is. Nothing in this release has run on Windows or macOS yet.

- Preferences > Plugins has a new Agent Programs group with a field for Claude Code, Codex, Cursor and Antigravity: where each program is on this computer, for when FormPath does not find it by itself. Leave a field empty and FormPath looks in the usual places, as before.
- What you enter there is protected the way the Claude Code place already was: only the FormPath window can change it, and if the settings file is changed by hand, none of the places is used until you enter them again in Preferences, which then says so.
- A Claude Code place saved by an earlier FormPath is kept after the update.
- When Codex, Cursor or Antigravity is not found, the message now says it can be given in Preferences.
- The new sentences are in every language FormPath carries; no native speaker has read them yet.
- The colour and size names FormPath shares with FormVis are now all defined in FormPath too. Nothing on screen changes.

## 0.58.0 · 2026-11-20

Starting and stopping cleanly, the desktop app's side. Nothing in this release has run on Windows or macOS yet.

- On Windows the engine ends together with the app however the app ends, even when the app is ended from the Task Manager or crashes.
- When the engine cannot start, the app shows one message before its loading window closes: what went wrong, the engine's last lines, its exit code and where its log is. On Windows the app could close without a word.
- The app waits at most 90 seconds for its engine to be ready, then says so, instead of waiting without end.
- On Windows the engine runs with no console window of its own. Set `FORMPATH_ENGINE_WINDOWED=0` when building to keep the console.
- On macOS, replacing an engine left behind by an earlier start works: an engine that had already ended could still look alive, so the start waited for it to go and was then refused.
- The terminal panel's guide says that Codex, Cursor and Antigravity each get a button when they are installed.
- The MCP note in Preferences names Claude Code, Codex, Cursor and Antigravity, in every language FormPath carries.

## 0.57.0 · 2026-11-19

Starting and stopping cleanly, the engine's side. Nothing in this release has run on Windows or macOS yet.

- The desktop app's engine stops when the app goes away, however the app ended: within about two seconds of the app's process ending, the engine leaves by itself. An engine could stay behind after a quit, most often on Windows.
- An engine that was left running without its app is ended and replaced the next time FormPath starts, so the app opens instead of meeting a stale engine.
- Only one copy of the desktop app can use a data folder at a time. A second copy says that FormPath may already be open and closes; the first keeps working. Until now each copy started an engine of its own on the same folder.
- When the app cannot start its engine, it says so before its loading window closes. On Windows the app could close without a word.
- The engine keeps a log: `Logs/formpath-engine.log` in the FormPath data folder (`Formpath` in your home folder), with what it did at start and why it stopped. When it has nowhere to write errors, they are kept in a file beside the log.
- Starting the engine program by itself (a double click on `formpath-engine`) opens FormPath instead of leaving an engine with no window.
- Not in this release yet: the part of the desktop app that ends the engine together with everything it started on Windows, and a failure message that quotes the engine's last lines.

## 0.56.0 · 2026-11-19

- Antigravity (Google's `agy` program) opens as its own tab in the terminal panel when it is installed, beside Claude Code, Codex and Cursor. When it is not found, the panel says where FormPath looked and how to install it.
- Claude Code, Codex, Cursor and Antigravity are found however FormPath was started. A window opened from the Dock, the Finder or the Start menu used to report programs installed by npm, Homebrew, a version manager or into the home folder as not installed, and a program that was found could still fail to start. FormPath now also looks in the usual install folders and in your shell's own PATH, and starts each program the way a terminal does.
- When an agent program is missing or does not start, FormPath says where it looked, what went wrong and how to install it. A path given in Preferences for Claude Code is still used first.
- `./formpath agents install` also adds FormPath to Antigravity (in `~/.gemini/config/mcp_config.json`), and `./formpath agents install antigravity` does only that. A server of the same name that FormPath did not write is left alone.
- `./formpath agents install` and `./formpath claude` find Claude Code the same way the app does.
- The engine starts when it has nowhere to write its log, the cause of a start failure a tester reported on Windows.
- FormPath's own tests never start a real agent program.
- The README, the manual and the agent pages name four agent programs, and the README states the current code size.

## 0.55.0 · 2026-11-19

- Only the FormPath window can change documents, open a terminal or choose which program Claude Code runs; the same requests from outside the app's window are refused. The command line (`./formpath cli`) counts as an outside agent and follows the choice in Preferences > Plugins.
- When an outside agent (Claude Code, Codex, Cursor or another MCP client) wants to make changes, the question names the agent and what it asked, and can be answered Deny, Allow once or Always allow. It goes away when the agent stops waiting and comes back after a reload if it is still waiting.
- Preferences > Plugins > Outside Agents is a choice of Ask each time, Allowed and Blocked, in place of the "Allow outside agents" checkbox.
- A Claude Code tab or Chat started inside FormPath works without that question, and its access ends when the tab is closed.
- The terminal panel can sit at the bottom or, in a window 1100 px wide or more, at the right. It remembers its side and size, and keeps the size it had before this version.
- Codex and Cursor open as their own tabs in the terminal panel when they are installed.
- The ask line under the terminal panel talks to Chat while the Chat tab is in front and asks Claude Code from any terminal tab, with the document name and selection added. Text typed while Claude is still working stays in the line.
- The terminal panel has a short guide the first time it is opened; people who already used the panel are not shown it.
- The terminal is loaded when the panel is first opened, not when FormPath starts.
- In the terminal panel, a program that has ended shows as a struck-through tab, and a problem in the panel shows as a note inside it instead of a toast.
- New theme: AMOLED Black, a true-black theme for OLED screens.
- The desktop app waits at most 10 seconds for its engine at start, then says the engine did not start.
- `./formpath agents sync` also writes `agents/manifest.json`, which says what FormPath offers agents, and `--check` fails when it is stale.
- The terminal panel's new labels, its guide and the outside-agents question and choice are in English in every language for now.
- The wiki and the agent skill say 93 tools in sixteen groups and describe how outside agents are asked; clone addresses name the nodemode-dev organisation; the README states the current code size.

## 0.54.1 · 2026-11-13

- In every language except English, an error message no longer appears when FormPath starts; it came from the Asset Export panel.
- Home's greeting, Projects, See all, the Recent and Projects pages, the status bar labels, the window buttons and several import notes now appear in all 25 languages.
- The three browser demo pages share one copy of their fonts, which cuts their size from 41.6 MB to 34.6 MB.
- The README states the code size again, so `./formpath counts --check` passes.
- An unused wand icon is gone from the icon set.

## 0.54.0 · 2026-11-13

- Home's side panel can be resized, hidden and shown again, and remembers its width. It shows the formpath mark with "by nodemode.ai" and has an Agents group for Claude Code, Chat with Claude and Terminal.
- Three demos (Poster and type, Icons and a logo, Patterns and colour) open from Home, Help > Demos or a command each, as new unsaved documents built with FormPath's own tools.
- The same three demos open as offline browser pages from `demo/` and `demos/`.
- The title bar has Claude Code and Terminal buttons that light while the terminal dock shows that kind of tab.
- `./formpath mcpb build` makes a Claude Desktop extension, and `./formpath mcp --attach` connects to a running FormPath without starting one.
- The repo carries a Claude Code plugin manifest, and its settings keep Claude Code from adding attribution lines to commits and pull requests.
- The three-star sparkle icon is gone: the Assistant button shows the agent icon, Magic Wand and Add New Effect have new glyphs, and a check keeps the sparkle out.

## 0.53.3 · 2026-11-11

- Cancelling a symbol or pattern edit puts the document back as it was even when the edit took more steps than History Options keeps; before, the edit group stayed and the symbol instance stayed hidden.
- PDF export draws characters the chosen font lacks, such as Greek in Inter or Chinese and Japanese, from a font that has them: Inter's own Greek, Cyrillic, Vietnamese and extended Latin files first, then a font installed on the computer. Create Outlines and outlined PDF text use the same fallback. When no font has a character, it stays an empty box and the export says which characters.
- Invisible characters (variation selectors such as the one after a heart, joiners and other format characters) and combining marks the font lacks are left out instead of starting a search through installed fonts or drawing a box. Colour emoji cannot be embedded in a PDF; they are named once in their own note, without a font search.
- The export notes belong to the export that made them: two exports at once no longer mix them, and an export an agent asks for answers the agent instead of showing a message in the window.
- A fallback font whose licence forbids embedding (OS/2 `fsType` restricted) is not embedded; that text is drawn as outlines instead.

## 0.53.2 · 2026-11-11

- An agent that calls formpath in the first half minute after the computer starts is told at once that formpath is not open, and the window opens for it; before, the call waited three minutes for a window that was not there. The engine tests no longer fail on a test machine that has just started.

## 0.53.1 · 2026-11-10

- The Path Eraser leaves paths it does not touch unchanged, and it tests the curve itself rather than the straight line between its points.
- Plug-ins and the assistant can no longer reach the file tools through internal tool names.
- Grayscale, CMYK and EXIF-rotated JPEGs export correctly to PDF.
- Undo marks keep pointing at the same state once the history is full.
- Cancelling a colour pick in the 3D panel closes its undo step.
- Make Fill Regions leaves the objects it cannot use where they were.
- Enter on Cancel, Delete or a dropdown button no longer applies the dialog.
- A self-referencing `use` or marker no longer hangs SVG import.
- In the desktop app, Claude Code, the Chat tab and the dock's terminals reach the engine on its real port instead of port 0, so Claude Code has formpath's tools there.
- An agent's call that timed out is dropped instead of running later in the next window that opens.
- Make with Top Object maps art the same way whichever way the top path winds.
- The Windows desktop build packs the frontend it has just built, so the installed app no longer shows the previous interface.
- `./formpath mcp`, `cli` and `i18n` run Python 3.12 or newer and say so when there is none, instead of failing on an older Python or a missing `python3`.
- Pattern fills repeat at the tile's own width and height.
- `formpath.bat` `mcp`, `cli`, `i18n` and `agents` return Python's exit code, so a failed check or command no longer reports success.
- A damaged DWG section map fails with a clear error instead of hanging.
- A DXF HATCH with a huge vertex or edge count no longer freezes DXF import.
- A cancelled drag unwinds both the document and the tool's own state.
- A Chat message that starts with "-", such as a bulleted line, reaches Claude Code as text.
- Pathfinder gives each hole to its nearest enclosing shape in nested contours.
- The stdio MCP bridge answers a slow tool call with a timeout instead of starting a second engine and sending the call again.
- SVG saved with editing preserved keeps the pixels of hidden, warped and symbol-only images.
- Agent tools hold counts to the ranges they advertise.
- Rotating or reflecting a Mirror repeat turns its axis too.
- An opened project's images are kept in the person's own data folder instead of a temporary folder shared by every account on Linux.
- The Rotate View tool turns with the pointer.
- Convert to Profile also converts pattern art, masks and region fills.
- Moving the library folder moves every project or none, and a project whose name is taken lands under a new name without overwriting an earlier moved copy.
- SVG import sizes files that are given in percent, keeps layer effects and maps bounding-box gradients through transforms.
- The Rotate, Reflect, Scale and Shear dialogs use the tool's reference point.
- `formpath.bat clean --all` removes the engine's venv even when `node_modules` is already gone.
- A clip group's text wrap follows its clipping path.
- The Windows engine install stops with a message when its venv cannot be made, instead of installing into the system Python.
- X, Y, W and H read and write the same bounds when Use Preview Bounds is on.
- `./formpath check`, `counts`, `doctor` and `agents` find the engine's venv in Git Bash on Windows.
- Mirrored DXF ellipses, lines and splines import where they are drawn.
- A document whose colour profiles cannot be found no longer keeps the previous document's colour tables.
- `./formpath agents sync` and `counts` read the stored command catalogue from `FORMPATH_DATA_DIR`, where the engine keeps it.
- Artboard Options keeps a coloured artboard background.
- Copy carries the brushes and global swatches used inside groups and type.
- `build_app` finds and installs the macOS app under its name, FormPath.app.
- Every action set gets a name no other set has, so saving one never replaces another's file.
- DXF export writes non-ASCII text and layer names as code page escapes, and the DXF reader decodes them.
- Chat finds the Claude Code conversations of an agent folder whose path has non-ASCII letters.
- Placing an image is one undo step.
- Deleting an earlier artboard keeps the same artboard active.
- Dialogs with enhanced dropdowns no longer leave popups and listeners behind when they close.
- A vanishingly small pie wedge is left out instead of being drawn as a full disc.
- A formpath .ai placed through its private data puts gradients and symbol type where they are drawn.
- Right-click, file drops and the Recolor picker hit the right spot in a rotated view.
- A Ctrl+Alt shear with Free Transform selects the copy.
- The agent command gate names real command ids, so Preferences stays the person's and Batch is flagged.
- Aligned and Fit DXF TEXT starts at its first baseline point.
- Contextual OpenType features work in fonts that wrap their lookups in extensions.
- A layer row press released outside the list no longer leaves a drag that moves objects later.
- Page thumbnails appear when Place is reopened during a thumbnail render.
- Backspace, Delete and the arrow keys step over a whole emoji.
- New Terminal opens a new shell when the dock is hidden.
- Clearing a number field in Preferences keeps its value instead of setting the minimum.
- Space activates a keyboard-focused button instead of switching to the Hand tool.
- An installed font that failed to load while the engine was down loads once the engine is up.
- Export goes ahead when the hidden Range field holds an invalid range.
- Graph Data keeps quotes, tabs and newlines in labels.
- Placing page 201 or later of a long PDF works.
- PNG, JPEG and TIFF exports record the resolution they were rendered at.
- Data merge exports data sets whose names differ only in case to separate files.
- Changed shortcuts show in the menus and replace the native menu accelerators at once.
- The EPS five-operand `image` operator reads one gray sample per pixel in any colour space.
- Number fields convert typed units and take a decimal comma, and dash fields keep their checked value.
- Two PDF exports running at the same time each point at their own resources.

## 0.53.0 · 2026-11-03

- The README follows the Form family layout, with the project's own screenshots.

## 0.52.9 · 2026-11-03

- The app icon is the unified family icon on the desktop, in the browser tab and in the README, and the compiled app, its windows and its page titles are named FormPath.
- The repository lists its code owners.

## 0.52.8 · 2026-10-31

- The Windows desktop app no longer opens to a blank window on PCs where an installer set the `.js` file type to `text/plain` in the registry: the engine now serves scripts and stylesheets with their real types.

## 0.52.7 · 2026-10-30

- The engine installs on Windows, where Python is named `python`, and the Windows desktop build packs the frontend into the engine with Windows paths.
- Scripts keep LF line endings on every checkout, and the `.bat` files keep CRLF.

## 0.52.6 · 2026-10-26

- The home screen no longer jumps down by 40 px when the empty Recent line appears, and the desktop splash holds its logo, line and bar in a fixed box so the logo does not move while the page loads.
- The repository gains a window smoke test (the built window under a slow CPU and network: no layout shift, no console error, no failed or refused request), which CI runs on every push.

## 0.52.5 · 2026-10-26

- Letters turned into outlines are closed paths, so a stroke no longer shows a gap at the seam of each letter.
- The repository gains its automated tests (engine guard, outside-agent consent, MCP, project files, Pathfinder, SVG, PDF and type outlines), which CI runs on every push.

## 0.52.4 · 2026-10-26

- The desktop release build keeps its symbols, since macOS builds fail on a stripped binary.

## 0.52.3 · 2026-10-25

- A web page can no longer reach the engine through an image or a link.

## 0.52.2 · 2026-10-25

- The engine answers only this computer's own window and agents.

## 0.52.1 · 2026-10-24

- The copyright holder in LICENSE and the README is NodeAgentc, Inc.
- The Home screen credit reads "by nodemode.ai" in every language.

## 0.52.0 · 2026-10-23

- The Shaper tool's scribble does the operation you choose: an Operation choice in the options bar (Merge, Punch or Delete; Merge by default), with Alt held for Punch and Shift for Delete. The scribble only picks which regions or shapes are affected; a choice that does not fit what was touched changes nothing and the status line says so.
- The `shaper` agent and MCP tool take a required `operation` (merge, punch or delete) for scribble.
- Labels for the new choices and messages in all 26 languages.

## 0.51.4 · 2026-10-23

- NOTICE.md lists pyspellchecker and its word lists, xterm.js, the terminal packages, the Pillow wheel libraries with the FreeType credit, certifi, the frozen Python packages and the desktop shell crates; the installers carry LICENSE and NOTICE.md.

## 0.51.3 · 2026-10-23

- Eight more features carry formpath's own names, in all 26 languages: AI Shape Fill, AI Vector from Text, AI Patterns, AI Recolor, Glyph Touch, Interlace, Recolor Art and Font Match. Command and MCP tool ids and saved documents are unchanged.

## 0.51.2 · 2026-10-23

- Four features carry formpath's own names, in all 26 languages: Trace Image, Fill Regions (with its Bucket and Selection tools), Shape Crafter and Pin Warp. Shortcuts, command ids, MCP tool names and saved documents are unchanged.
- The translations of those features were written new; they no longer follow another product's localized names.
- NOTICE.md and the README carry the trademark notice; the README and the agent instructions no longer compare formpath with another product.

## 0.51.1 · 2026-10-22

- Releases are built by formcompiler (`nodemode-ai/formcompiler`), the release pipeline for every form* app, and published on its release page as `formpath-vX.Y.Z`. formpath's own GitHub Actions now only run the checks, on main, on pull requests and on `compile_vX.Y.Z` branches. A release starts when a `compile_vX.Y.Z` branch is pushed. The steps are on the wiki's Releasing page.
- The updater looks for new versions in formcompiler's `formpath-updates` feed.
- No change to the app itself.

## 0.51.0 · 2026-10-22

- Preferences follows the Form family: a floating rail of section tabs that folds to icons, every section as a foldable card in one scrolling pane that the rail follows, and a line from the active tab to the pane.
- The status bar follows the Form family: undo, redo and zoom tools with a typed zoom field, the artboard size, an info readout that cycles with a click, the tool hint, and a Working indicator that never flashes for quick jobs.

## 0.50.0 · 2026-10-22

- The title row follows the Form family: on macOS it leaves room for the traffic lights and drags the window; on Windows and Linux, View > Custom Title Bar draws Minimize, Maximize and Close in it. The row shows the document name and the window title follows it.
- macOS menu bar: Undo, Redo, Cut, Copy, Paste and Select All work inside text fields, check items show their state, and View > Menus in Window keeps the menus in the window.
- A new Home screen: navigation (Start, Recent, Projects), a greeting, a start card, recent files with filter, sort and grid or list, and the document presets; a preference brings Home back when the last document closes.
- All 28 Form family themes, so a theme picked in another form app shows the same here.

## 0.49.0 · 2026-10-22

- The desktop app starts like the rest of the Form family: a rounded splash card with the formpath icon, Starting formpath and a loading bar; the main window stays hidden until its page has painted, then appears whole at least 2.6 s after launch. On macOS the title bar is an overlay with the traffic lights centred in a 38 px row.
- The owner's icon is the master (`assets/formpath_icon_macos.png`); the macOS `icon.icns` now keeps its margin and shadow, so it no longer sits larger than the rest of the family in the Dock.

## 0.48.0 · 2026-10-21

The project is renamed from formpth to formpath.

### Changed

- Every name, file, folder, script, module, skill pack, MCP tool prefix (`mcp__formpath`), environment variable (`FORMPATH_*`), storage key and translation now says formpath: `./formpath`, `formpath.bat`, `backend/formpath_engine.py`, `frontend/src/styles/formpath.css`, `assets/formpath_icon.*`, `.claude/skills/formpath-skillset` and `formpath-harness`.
- The desktop identifier is `ai.nodemode.formpath` and the update endpoint is `nodemode-ai/formpath`.
- The `.fpth` project extension is unchanged, so existing projects still open.

### Upgrading

- Rename any `FORMPTH_*` variables in your `.env` to `FORMPATH_*`.
- Preferences and panel layout saved in the browser under the old name start fresh, and the desktop app keeps its data under the new identifier.
- Re-add the MCP server in other agents as `formpath` if they were set up by hand.

## 0.47.0 · 2026-10-16

Plan v0.10.0 phase 43, second part: the rest of the defects the seventh audit found.

### Added

- Adobe RGB (1998) compatible and Display P3 working spaces, built by formpath from their published definitions.
- View > Proof Setup presets: Working CMYK, each installed CMYK profile, Monitor RGB.
- The Effect Gallery groups its filters in folders (Artistic, Brush Strokes, Distort, Sketch, Stylize, Texture), includes the vector Distort and Stylize effects, and stacks several effect layers as one effect.
- Asset Export settings per asset, with several assets edited at once; Collect for Export in the canvas context menu.

### Fixed

- Image Trace keeps rectangle corners sharp and edges straight.
- Text to Pattern scales the generated art into the tile; pattern swatches show their tile.
- The Print dialog preview shows marks and bleed, a chosen plate and the colour-managed look.
- Saving and downloading a project after a linked file changed on disk; a link that cannot be read is named.
- The Links panel shows which PDF or AI page is placed.
- OpenType options a font does not have are disabled one by one.

## 0.46.0 · 2026-10-16

Plan v0.10.0 phase 43, first part: defects the seventh audit found by driving the interface.

### Fixed

- The Pen and Pencil start on path intersections; intersection snapping outranks path snapping.
- Snap to Grid snaps both corners of a drawn shape and moved edges.
- The Smooth tool rounds corners and reduces jaggedness (Fidelity option).
- Direct Selection on a live shape's corner moves only that anchor.
- Average with whole paths selected averages all their anchors.
- Warp, Twirl, Pucker and Bloat add points as they deform (Detail option); Trap handles a lighter shape that contains the darker one.
- Layers panel: clicking a row selects its object, double-clicking the name renames inline, double-clicking elsewhere opens Layer Options, and locking a layer deselects its objects.
- Typed values in the Colour panel apply on Enter, Tab and blur.
- Dialog colour fields take a typed hex value, and dialogs select their first text field, so swatch colours and names can be typed.
- The Gradient tool works on the active fill or stroke.
- The Actions panel shows the engine's real status.
- Separations Preview turns Overprint Preview on while a plate is shown.
- Switching the interface language keeps open documents.
- Gradient mesh colours spread smoothly across patches, on the canvas and in every export.

## 0.45.0 · 2026-10-16

Plan v0.9.0 phase 42: the seventh independent audit, the first to drive every row through the interface.

### Fixed

- The floating contextual task bar drew over open menus and swallowed clicks on them; it now sits under menus, popovers and dialogs.

### Changed

- `docs/PARITY.md`: 65.5 of 76 (86.2 percent), 55 Full and 21 Partial, from the seventh independent audit; additions 11 of 12. Each Partial row names the interface defect the audit found.

## 0.44.0 · 2026-10-16

Plan v0.9.0 phase 41: files and 3D.

### Added

- Photoshop export with Write Layers and Maximum Editability: layer groups, editable type layers and shape layers (solid or gradient fill, vector mask, vector stroke), with anything else as pixel layers and named in the export message. `export_file` takes `psd_edit`.
- 3D: an on-canvas rotation widget (X, Y and Z rings, free rotate, Shift for 15 degrees, double-click to reset) that redraws the object while you drag, and a live preview in the 3D panel to orbit, with draggable light handles.

### Fixed

- In a browser, File > Place, Relink, Relink from Folder and Unembed now keep file handles, so PNG and JPEG can be placed linked and PDF, PSD and TIFF offer Link; the Place dialog says when a file cannot be linked.

## 0.43.0 · 2026-10-16

Plan v0.9.0 phase 40: canvas proof and snapping.

### Added

- Smart Guides snap to the nearest point on any path and to path intersections, with labels and the segment highlighted; equal-spacing markers show their distance. Preferences > Selection and Snapping: Anchor/Path Labels, Measurement Labels, Object Highlighting, Spacing Guides.
- Knife: Alt cuts a straight line, Shift+Alt at 45 degrees. Eraser: Alt erases a rectangle.
- The Gradient panel's Classic and Perceptual choice is labelled Method.

### Fixed

- Scissors missed a segment under another filled shape and ignored compound paths; Knife fused a selected group; Eraser skipped open paths and treated stroke-only shapes as fills.
- EPS and `.ai` export dropped the perceptual gradient method.
- New type in a new document was white on a white artboard; it is now black with no stroke unless a fill was picked.
- Adding or duplicating layers shifted the rows below; rows now move by transform.

## 0.42.0 · 2026-10-16

Plan v0.8.0 phase 39: the sixth independent audit, and two defects it found.

### Fixed

- Placing one page of a multi-artboard `.ai` embedded through its Illustrator data brought in every artboard; it now brings in the objects on the chosen artboard.
- PNG and JPEG exports record the export resolution (300 ppi reads back as 300 ppi).

### Changed

- `docs/PARITY.md`: 73 of 76 (96.1 percent) from the sixth independent audit, which graded six rows Partial: Placed images, `.ai`, Raster export, 3D and Materials, Smart Guides, and Eraser, Scissors and Knife.

## 0.41.0 · 2026-10-16

Plan v0.8.0 phase 38: modern Illustrator files.

### Added

- PDF-compatible `.ai` files open through Illustrator's private data (zlib and Illustrator 24 ZStandard): layers, sublayers, hidden and locked states, object names, every artboard, raster images, gradients with stop opacity, art styles as graphic styles, and styled objects as the editable source with live Drop Shadow, Outer Glow, Feather, Round Corners, Offset Path, Transform or stroke alignment. The file's CMYK profile becomes the document's CMYK working space.
- A guard renders each artboard against the file's own PDF page and opens through the page when more than 12 percent of pixels differ. On 36 real files from Illustrator 13 to 24, 33 opened through the private data and 3 fell back.
- Placing an `.ai` embedded uses the private data.
- Export `.ai` writes Illustrator private data (layers, sublayers, groups, clip groups, compound paths, gradients, spot colours, symbols, artboards, images; type as outlines). Not yet confirmed in Illustrator itself.

### Known gaps

- Placed symbol instances and art, pattern and scatter brushes on strokes come in expanded, as do live effects formpath has no equivalent for; opacity masks are dropped.

## 0.40.0 · 2026-10-16

Plan v0.8.0 phases 36 and 37: the four rows the fifth audit found Partial.

### Added

- Vector effects (warp, Free Distort, Pucker and Bloat, Roughen, Transform, Tweak, Twist, Zig Zag, Round Corners, Scribble and the path effects) on groups, layers and live type, on the canvas, in bounds and hit testing, in Expand Appearance and in every exporter; type stays editable.
- Layers panel menu: Duplicate Layer, Duplicate Selection, Merge Selected, Flatten Artwork, Release to Layers (Sequence and Build), Reverse Order, New Sublayer, Layer Options; MCP `layer_action`.
- Export GIF and PNG-8 (Perceptual, Selective, Adaptive palettes, dither, interlacing, transparency and matte), 24-bit BMP, and layered Photoshop PSD with an ICC profile. Every raster export takes a resolution in ppi and an anti-aliasing choice (Art Optimized, Type Optimized, None).
- Place PDF and `.ai` (page picker, Crop To; linked or embedded), PSD (flattened or layers to objects) and TIFF; open PSD and TIFF directly. The MCP `place` and export tools take the new formats.
- 122 new strings in all 25 languages.

### Changed

- `docs/PARITY.md`: 75.5 of 76 (99.3 percent), self-graded; `.ai` is the one Partial row.

## 0.39.0 · 2026-10-16

Plan v0.7.0 phase 35: the fifth independent audit, and three known defects.

### Fixed

- A 33,000-object DWG opened in 12 to 20 seconds (88 in one run) because the Layers panel built a row for every object; the panel now draws only the rows in view, and the same file opens in about 1.3 seconds. Large SVG and PDF files benefit the same way.
- PDF/A-2b with printer's marks wrote a CMYK registration colour the standard forbids; marks are drawn in RGB under PDF/A.
- The DWG reader reads an entity's handles in the specified order (reactors and extension dictionary before the R2000 neighbour links); no sample changed.

### Changed

- `docs/PARITY.md`: 73.5 of 76 (96.7 percent) from the fifth independent audit, which graded five rows Partial: Layers, Distort and Transform, `.ai`, Raster export and Placed images.

## 0.38.0 · 2026-10-16

Plan v0.7.0 phase 34: generative controls, DWG, 3D models.

### Added

- Text to Vector Graphic, Generative Shape Fill and Text to Pattern: Detail, style presets, style reference from artwork or an image, effects, colour and tone presets or a custom palette; repaired and validated output with gradients, strokes and compound paths; Shape Strength; pattern tile size, layout, spacing and a seamless check. The MCP tools take the same options.
- File > Export > AutoCAD Drawing (.dwg), written as AutoCAD 2000; `export_file` writes .dwg.
- DWG R2007 opens natively.
- 3D per-surface materials; File > Open and Place read .obj (with .mtl) and .glb or .gltf models as 3D objects.
- Illustrator (.ai) export writes top-level layers as Acrobat layers.
- 62 new strings in all 25 languages.

### Changed

- `docs/PARITY.md`: 74.5 of 76 (98.0 percent), self-graded pending the next independent audit.

## 0.37.0 · 2026-10-16

Plan v0.7.0 phase 33: files.

### Added

- SVG import: pattern fills and strokes, masks, blur, drop shadow and glow filters as live effects, markers, styled tspans and text on a path; formpath's own SVG round-trips without its native copy.
- EPS import brings in images (image, colorimage, imagemask) with the common PostScript filters.
- PNG, JPEG, WebP and TIFF embed the document ICC profile (Embed ICC Profile in Export); CMYK TIFF converts through the document profile.
- Separations print as vector plates; the Ink Manager turns inks off, converts spots to process and aliases spots.
- PDF: live text as runs, AES-256 passwords and permissions, PDF/X-1a, PDF/X-3 and PDF/A-2b, compression options, Acrobat layers from top-level layers; PDF import reads layers and ICC-based colours. The Export dialog has General, Marks and Bleeds, Compression and Security tabs. `export_file` takes the same options.
- 88 new strings in all 25 languages.

### Changed

- PDF gradient fills whose stops have opacity are rasterised, as gradient strokes were, so the fade is kept.
- `docs/PARITY.md`: 72.5 of 76 (95.4 percent); SVG in and out is Full.

## 0.36.0 · 2026-10-16

Plan v0.7.0 phase 32: Pathfinder and shapes.

### Added

- Live compound shapes: Alt-click a Shape Mode in Pathfinder, or Make Compound Shape; children stay editable with their own mode; Expand and Release.
- Effect > Pathfinder: Add, Intersect, Exclude, Subtract, Minus Back, Divide, Trim, Merge, Crop, Outline, Hard Mix, Soft Mix and Trap as live effects on groups.
- Pathfinder Options: precision, Remove Redundant Points, Divide and Outline Will Remove Unpainted Artwork.
- Live polygons and stars keep inverted and chamfer corners; Object > Shape > Convert to Rectangle, Rounded Rectangle, Ellipse, Polygon or Star, and Convert to in Properties.
- Width tool: move, resize one side, duplicate and delete width points; Width Point Edit; Flip Along, Flip Across, Add to Profiles, Delete Profile, Reset Profiles.
- MCP: `pathfinder` takes `live`; `edit_shape` takes `corner_type` and `convert_to`; `set_stroke` takes `width_points`, flips and custom profiles.
- 52 new strings in all 25 languages.

### Changed

- Variable-width strokes now sample at every width point, so a width point in the middle of a two-anchor path shows.
- `docs/PARITY.md`: 72 of 76 (94.7 percent), the audited 70.5 plus three rows built since.

## 0.35.0 · 2026-10-15

Plan v0.6.0 phase 31: the fourth independent audit, and three rows narrowed.

### Added

- DWG R2000, R2004, R2010, R2013 and R2018 open natively, no converter needed; R2007 and older still use an installed converter.
- 3D Graphic material: an image or symbol as the surface texture with scale, rotation and offset; Roughness and Metallic. MCP `three_d` takes the same.
- Legacy `.ai` files bring in pattern swatches, symbols and calligraphic, art and pattern brushes.
- 55 new strings in all 25 languages.

### Changed

- `docs/PARITY.md`: 70.5 of 76 (92.8 percent) from an independent audit of v0.34.0, down from the self-graded 74.5. Eleven rows are Partial; the page lists what each lacks.

## 0.34.0 · 2026-10-15

Plan v0.6.0 phase 30: printing, import and 3D.

### Added

- File > Print: paper and orientation, fit, percent or tiled scaling, printer's marks and bleed, composite or separations, colour handling by formpath or the printer, live page preview.
- Proofing uses the display profile the engine detects (colord, X11, ColorSync, Windows, or FORMPATH_DISPLAY_PROFILE); Preserve CMYK Numbers works.
- PDF import: soft masks, image masks, mesh shadings, tiling patterns, and encrypted files (Standard handler R2 to R6) with a password prompt; `open_file` takes `password`.
- `.ai` files saved without PDF compatibility open, including AI9 private data compressed with Deflate or ZStandard.
- 3D: Inflate and Map Art under ray tracing.
- 65 new strings in all 25 languages.

### Changed

- The content security policy allows blob: frames and objects, so printing can load the generated PDF.
- `docs/PARITY.md`: 74.5 of 76 (98.0 percent), self-graded; colour management and print and PDF in and out are Full.

## 0.33.0 · 2026-10-15

Plan v0.6.0 phase 29: vector PDF, translations, verification and a steady window.

### Added

- PDF export writes opacity masks as soft masks, gradient meshes as Coons patch shadings, patterns as tiling patterns and freeform gradients as triangle shadings; only raster effects stay images. A test document fell from 1.64 MB to 240 KB.
- Printer's marks set their page information in an embedded subset of Inter, so PDF/X-4 files carry no unembedded font.
- The 68 strings added in 0.32.0 in all 25 languages.

### Fixed

- Opening a document, from any path, and selecting or deselecting objects no longer move the Properties column, the status bar or the Layers panel.

### Verified

- DWG from AutoCAD 2000, 2004, 2007, 2010, 2013 and 2018 converts through LibreDWG dwg2dxf; a 2018 drawing opens with its three layers and 80 paths, and the toast names the converter and what DXF leaves out.

## 0.32.0 · 2026-10-15

Plan v0.6.0 phase 28: the five Partial rows, first pass.

### Added

- Colour management on LittleCMS: Edit > Color Settings, Assign Profile, Convert to Profile; View > Proof Setup and Proof Colors; installed, system and loaded ICC profiles; formpath Generic CMYK when no press profile is loaded. MCP `list_color_profiles`, `set_color_settings`, `convert_to_profile`, `proof_colors`. 92 MCP tools.
- PDF export writes live, searchable type with embedded font subsets (fontTools); PDF/X-4 with the CMYK profile as the output intent (`export_file` `pdf_standard`).
- Export > Illustrator (.ai): PDF-compatible, every artboard a page, reopens fully editable.
- DWG opens through the ODA File Converter or LibreDWG's dwg2dxf when installed, in the window and through `open_file`.
- 3D and Materials: lighting presets and up to eight lights, Render with Ray Tracing at three qualities, brushed metal, wood and rough materials.

### Known

- 68 new interface strings show in English in the other 25 languages until the next translation pass.

## 0.31.0 · 2026-10-15

The re-grade, and the rows it found short.

### Added

- Object > Generative > Text to Vector Graphic: Subject, Scene, Icon or Pattern from a prompt, three variations, placed as editable paths; MCP `text_to_vector`.
- Generative Recolor in Recolor Artwork: palettes from a prompt remap the artwork's colours; MCP `generative_recolor`. Both run on the model set for the Assistant. 88 MCP tools.
- Stars take a live corner radius; live rectangles, polygons and stars stay live when their corners are rounded.
- Attributes panel: Overprint Fill and Overprint Stroke; `set_paint` takes `overprint_fill` and `overprint_stroke`.

### Fixed

- Package copies fonts formpath bundles as well as installed ones.
- Document Setup is one undo step.
- The preference to show the side column as icons in a narrow window now does so.

### Changed

- `docs/PARITY.md`: 73.5 of 76 (96.7 percent) after a third independent audit (71 at v0.30.0) and the rows built since; the 12 plan additions graded 12 of 12.

## 0.30.0 · 2026-10-15

Output, and the home screen fixed.

### Added

- Export TIFF (RGB, RGBA or CMYK; PackBits, LZW or Deflate; set resolution) and an artboard Range for every format.
- PDF marks and bleed: trim, registration, colour bars and page information, document or custom bleed, BleedBox and TrimBox; Document Setup gains bleed.
- File > Package... collects the document, linked images and fonts into a folder with a report. Window > Document Info.
- View > Overprint Preview and Window > Separations Preview (process and spot plates).
- Edit > Spelling > Auto Spell Check; Find Similar Fonts in the Character panel; Create Swatch Info; Smooth... with an amount; Simplify shows the original outline while previewing.
- Hand-written descriptions and Use when sentences for agents on the most used commands; `./formpath counts --commands --check`; `./formpath i18n prune` and `untranslated`.

### Fixed

- The home screen covers the workspace: the Properties column, panel tabs and Layers list no longer show through it. No raw z-index values remain outside the token scale.

## 0.29.0 · 2026-10-15

What professionals ask Illustrator for.

### Added

- A large canvas: artboards up to 163,440 pt (2,270 in) a side, PDF pages beyond 14,400 pt written with UserUnit, raster export tiles past the 16,384 px browser limit.
- Edit > Spelling: Check Spelling (Ctrl+I) and Edit Custom Dictionary, on a bundled word list with a personal dictionary.
- Gradients: Method Classic or Perceptual (OKLab) and Dither. Rasterize: colour model Color, Grayscale, Bitmap or Palette with diffusion or pattern dithering and custom colours.
- Preferences: Show generative features (off hides every generative entry point), anchor point and handle display size, Scale corners and Smart Guides construction angles.
- View > Help Bar, Window > Contextual Task Bar, Edit > Paste on Selected Artboards; Find Similar Fonts in the engine (`/api/fonts/similar`).
- The new strings in all 25 languages.

## 0.28.0 · 2026-10-15

Path and transform depth.

### Added

- Scallop, Crystallize and Wrinkle tools beside Warp, Twirl, Pucker and Bloat.
- Smart Guides snap to tangents and perpendiculars and to a list of construction angles; the Knife snaps to Smart Guides.
- Object > Ungroup All; Object > Pathfinder with the existing operations plus Hard Mix, Soft Mix and Trap; Object > Object on Path (Attach, Arrange); Object > Transform > Scale Corners.
- Simplify: Straight Lines, Angle Threshold and a point count; Transform Each: absolute sizes.
- The new strings in all 25 languages.

### Changed

- The Anchor Point tool ignores a drag under 3 px, so a click converts the point.

## 0.27.0 · 2026-10-15

The interface in 26 languages.

### Added

- Preferences > Interface > Language: English (the default) and 25 more, from Spanish and Brazilian Portuguese to Japanese, Chinese, Korean, Thai and Vietnamese, using Illustrator's localized terms. The window reloads in the chosen language and shows it from the first frame; document content, layer names, the terminal and chat replies stay as typed.
- `./formpath i18n extract|check|missing|export|import` to harvest the interface's strings, check every language and review one through CSV.

## 0.26.0 · 2026-10-15

The agent inside the window, the command catalogue, a one-run desktop build and Live Corners on any path.

### Added

- Terminal dock (Window > Terminal): real shells over engine PTYs, a Claude Code button that runs the person's own `claude` connected to formpath's tools without the outside-agent question, a Chat tab that answers through Claude Code in plain words, Restart, Hide and an ask bar that adds the document and selection as context.
- `./formpath claude` and `formpath.bat claude`: Claude Code in the current terminal with formpath's MCP server attached.
- The command catalogue: 649 menu commands and tools with group, menu path, description, parameters, risky and enabled state, mirrored to the engine. MCP `describe_command` and `run_commands` (one undo step); `list_commands` filters by group and word; `run_command` takes parameters. `GET` and `POST /api/commands`, and `./formpath cli list|describe|run`.
- `build_app` and `build_app.bat`: install, build the window, freeze the engine and bundle the desktop app in one run; DMG and Applications install on macOS, a `.deb` on Linux.
- Live Corners on any path: per-point Round, Inverted Round or Chamfer corners with absolute or relative radius, Direct Selection widgets with drag, Alt-click and double-click, a red limit preview, Object > Path > Corners... and Expand Corners; drawn the same on the canvas, in SVG and in PDF.

### Fixed

- Calls from the in-app Claude Code and Chat tabs run while outside agents are switched off.

## 0.23.0 · 2026-10-10

Files and generation. Every one of the 76 parity rows is built; an independent audit of the code puts parity at 72 of 76, 94.7 percent (68 Full, 8 Partial).

### Added

- DXF: open, place and drop ASCII DXF from R12 to 2018 (lines, polylines with arcs, circles, ellipses, splines, text and MTEXT, hatches, solids, dimensions, blocks and attributes, layers with colours and lineweights) with DXF Import Options; export AutoCAD 2000 or R12 with units, scale and type as text or outlines.
- EPS: Level 3 export per artboard in RGB or CMYK with real gradient shadings; formpath's own EPS reopens editable, and other EPS opens through a PostScript path reader. DWG is refused with a message to convert to DXF.
- Generative Shape Fill, Generate Patterns and Retype panels, running only on the model set for the Assistant and disabled until one is set. Model SVG is cleaned of scripts, images, event handlers and links before import.
- Retype matches outlined type to installed fonts by letter shape without a model, and reads text in images with a model that reads images; Preferences > Plugins has "The model reads images".
- MCP tools `generative_shape_fill`, `generate_patterns` and `retype`; EPS and DXF in open, place and export. 84 tools.

### Changed

- `docs/PARITY.md` takes its grades from a second independent audit, with PDF held at Partial; Smart Guides drops to Partial for fixed construction angles.

### Fixed

- The Export dialog no longer moves when its format changes.

## 0.22.0 · 2026-10-10

Libraries, paint and links. Parity is 69 of 76, 90.8 percent.

### Added

- Swatches: colour groups as folders with drag and drop, tint and registration swatches, 15 swatch libraries in a Swatch Library panel, User Defined libraries, and ASE swatch files opened and saved.
- Spot colours and their tints are written to PDF as Separation colour spaces; [Registration] prints on every plate.
- Recolor Artwork: a smooth or segmented colour wheel, reduce to a colour count, merge and separate, recolor from a colour group or library, the Color Theme Picker, shuffles and colour job presets, with a live preview. The Color Guide can be limited to a library.
- The Bristle brush, pen pressure from the Paintbrush, five-tile pattern brushes, art brushes that stretch between guides and flip, five brush libraries and Save Brushes.
- Symbol editing mode, Redefine, Duplicate, Replace, Reset Overrides and Symbol Options; dynamic symbols with per-instance part overrides; 9-slice scaling; registration points; five symbol libraries.
- Image Trace at the image's own resolution in a worker, with Corners, Noise, Method, palettes, centreline strokes, Snap Curves to Lines and an Outline preset.
- Real linked images: Place Linked, Linked, Modified and Missing states, Update, Relink from Folder, Go To Link, Embed and Unembed, with a cached preview in `.fpth`.
- MCP tools `swatch_library`, `swatch_group`, `new_brush`, `brush_library` and `links`; new options on `recolor`, `add_swatch`, `apply_brush`, `image_trace`, `place_image` and the symbol tools. 81 tools.

### Changed

- Outline Stroke and Expand Appearance follow brushes.
- Image Trace swaps in the tracing object at once and fills it when the trace finishes.

## 0.21.0 · 2026-10-10

The Perspective Grid. Every drawing row is Full; parity is 66 of 76.

### Added

- View > Perspective Grid with one, two and three point grids, Define Grid with live preview, saved grid presets, Show, Lock, Snap and the plane widget.
- Perspective Grid tool (Shift+P) to move vanishing points, the ground and the planes, and Perspective Selection tool (Shift+V) to move, copy, scale and move perpendicular on a plane (5), and to drag flat art and type onto a plane.
- Shape tools draw on the active plane, chosen with 1 to 4 or the plane widget, while the grid shows.
- Art attached to a plane re-projects when the grid changes; type stays editable; Object > Perspective > Attach to Active Plane, Release with Perspective and Move Plane to Match Object.
- The `perspective` MCP tool. 76 tools.

### Changed

- Number fields in dialogs are wider, so three-digit values are no longer cut off.

## 0.20.0 · 2026-10-10

Data: graphs, variables and data merge, and Actions with Batch. Parity is 65 of 76.

### Added

- Nine graph tools (Shift+G): column, stacked column, bar, stacked bar, line, area, scatter, pie and radar, as live graphs. The Graph Data window takes typing, pasting from a spreadsheet and CSV, with transpose and Switch X/Y. Graph Type covers the options and combined graphs; column and marker designs; series styles survive data edits; scaling redraws the graph.
- Window > Variables: text, image, visibility and graph variables bound to objects; data sets captured, updated and stepped through live; CSV and JSON import; Export Variations as PNG, SVG, PDF or `.fpth` per data set.
- Actions record dialog values, transforms including tool drags, drawn shapes, fills, strokes, opacity and graphic styles; per-step and modal toggles, stops, editing, reordering and duplicating; sets saved as `.fpaction` files in `~/Formpath/Actions`, with a Default Actions set.
- File > Automate > Batch: run an action over a folder of `.fpth`, SVG and PDF files or over the document's data sets, with a log.
- History: New Document from State and History Options with the undo limit.
- MCP tools `graph`, `variables` and `actions`. 75 tools.

### Changed

- Actions live in the engine's library instead of browser storage.

## 0.19.0 · 2026-10-10

New tools: Puppet Warp, Dimension, Shaper and Intertwine. Parity is 62.5 of 76.

### Added

- Puppet Warp tool (J): pins on the art, drag a pin to bend while the others hold, Alt-drag to twist, Shift to select several, Delete, Expand and Show Mesh. The solve keeps each part of the art as rigid as it can; type, images and symbols are carried in an envelope.
- Dimension tool (Shift+I): linear (horizontal, vertical, aligned), angular, radius and diameter dimensions that keep measuring when moved or scaled and relabel when the document units change, with units, precision, scale ratio, arrow style, label font and position in the options bar, and Expand.
- Shaper tool (Shift+N): gestures become live rectangles, rotated rectangles, circles, ellipses, triangles, polygons and lines; scribbles punch out, merge or delete regions; Shaper Groups keep their source shapes, with Faces and Shapes modes, face fills and Expand.
- Object > Intertwine > Make, Release and Edit, and the Intertwine tool (Shift+J): click an overlap to flip or cycle which object is on top, drag to draw a zone; exported with real clip paths.
- The Measure tool shows area and perimeter for closed shapes.
- MCP tools `puppet_warp`, `add_dimension`, `shaper` and `intertwine`. 72 tools.

### Changed

- Options bar drop-downs have a fixed width, so changing a value no longer shifts the bar.

## 0.18.0 · 2026-10-10

Type depth. Every type row is Full; parity is 58.5 of 76.

### Added

- Variable fonts: the font menu marks variable faces and filters to them, named instances appear as styles, and the Character panel has a slider for each axis the font declares. Glyphs are drawn at the chosen axes on the canvas, in Create Outlines and in PDF; SVG keeps `font-variation-settings`.
- Touch Type tool (Shift+T): move, scale and rotate single characters with a box and handles or the arrow keys, with values in the options bar. The text stays live.
- Hyphenation in line breaking with words longer than, after first, before last, hyphen limit, zone and capitalized words, from a rule-based English syllable splitter.
- Justification settings: word spacing, letter spacing and glyph scaling as minimum, desired and maximum, and single word justification.
- Window > Type > Tabs: a ruler with left, centre, right and decimal stops, leaders and Align On.
- Character rotation, optical kerning measured from glyph outlines, and Bullets and Numbering in the Paragraph panel.
- `set_text` takes `axes`, `touch`, `rotation`, `kerning`, `hyphenation`, `justification`, `tabs` and `list`.

### Changed

- A tab with no stops advances to a 36 pt grid, so documents with tabs lay out again.
- The fonts service reports variable faces, and an unknown italic style now finds an italic face of the family.

## 0.17.0 · 2026-10-10

Honest parity and the first gap release. Parity is now graded on the full 76-row Illustrator 30 baseline: 56 of 76.

### Added

- Attributes panel: non-zero or even-odd fill rule and Reverse Path Direction, for compound paths and single paths.
- Effects on a single fill or stroke from the Appearance panel and `apply_effect` with `item`; appearance on groups and layers; Graphic Style Libraries, Redefine Graphic Style and styles that stay linked.
- Gradients along and across strokes, drawn and exported.
- Knockout Group in three states, drawn on the canvas and written to SVG and PDF; opacity mask Disable and Link and the new-mask defaults.
- Vertical Type, Vertical Area Type and Vertical Type on a Path, set in columns with upright and rotated glyphs, a vertical caret and Type Orientation, in outlines, SVG and PDF.
- Area Type Options with rows, columns, gutter, inset and first baseline; Type on a Path Options with Rainbow, Skew, 3D Ribbon, Stair Step, Gravity, alignment, spacing and Flip; start, end and centre brackets on the canvas.
- Free Transform widget and modes: Constrain, Free Transform, Perspective Distort and Free Distort, with the modifier keys. Distortions are projective; type, images and symbols are carried in an envelope and type stays editable. Ctrl on a side handle shears.
- The bounding box turns with the object, and Object > Transform > Reset Bounding Box.
- Editable envelope meshes (Direct Selection and the Mesh tool add, move and remove points and lines), Envelope Options, Edit Contents and Edit Envelope, Reset with Mesh and Reset with Warp. Type and images inside an envelope are distorted.
- MCP: the `attributes` and `opacity_mask` tools, knockout on `set_object`, `gradient_mode` on `set_stroke`, orientation and path and area type options on `add_text` and `set_text`, envelope mesh actions, and `corners`, `perspective` and `reset_bounding_box` on `transform`. 68 tools.

### Changed

- `docs/PARITY.md` grades the 76-row baseline (49 Full, 14 Partial, 13 None) instead of the narrower 59-row list, and no longer counts controls that only stored a value.
- Outline Stroke follows dashes and width profiles.

### Fixed

- The agent bridge accepts calls only from the formpath window that holds its session secret, on the app's own origin; a missing consent answer counts as not allowed.
- Plugin frames have no network access, and the app embeds no other frames.
- Knockout Group, the Within, Along and Across stroke gradient buttons, Vertical Type and Type on a Path Flip no longer only store a value.

## 0.16.1 · 2026-10-08

Third-party credits.

### Changed

- `NOTICE.md` credits the six Lucide icons in the shell's icon set (link, unlink, pilcrow, move, maximize and smart object) and carries Lucide's ISC license text.

## 0.16.0 · 2026-10-07

Map Art, 3D shadows and a tilting Inflate. Every parity row is Full.

### Added

- Map Art: a symbol on the front face of an Extrude or Plane, with scale, offset and Shade Artwork. It follows the face's rotation and perspective, is clipped to the face and exports to SVG and PDF.
- 3D shadows behind or below the object, with distance, softness and opacity.
- Inflate turns in X, Y and Z, ray-cast with soft edges.
- Map Art and Shadow sections in the 3D and Materials panel, which now shows Rotation for Inflate too.
- `three_d` takes `map_symbol`, `map_scale`, `map_x`, `map_y`, `shade_art`, `shadow`, `shadow_position`, `shadow_distance`, `shadow_softness` and `shadow_opacity`, and rx, ry, rz for Inflate.

### Changed

- Effect dialogs edit text parameters.
- Parity is 59 of 59.

## 0.15.0 · 2026-10-07

3D and Materials.

### Added

- 3D effects: Extrude & Bevel (depth, cap, classic or rounded bevel), Revolve (angle, offset, from the left or right edge), Inflate and Plane, live on paths, compound paths, type and groups. Position presets, X, Y and Z rotation and perspective; plastic, matte, metal, wireframe and flat materials; light direction, intensity, ambient light, highlight and shading colour. Caps keep the object's own paint, gradients included.
- Window > 3D and Materials panel, and Effect > 3D and Materials for each kind.
- 3D exports to SVG and PDF as vector faces, and Expand Appearance turns it into shaded paths.
- The `three_d` MCP tool with named positions and partial updates. 66 tools.

### Changed

- Type outlines are available synchronously once a font has loaded, which 3D uses for type.

## 0.14.0 · 2026-10-07

The Effect Gallery.

### Added

- 55 Photoshop effects as live raster effects: Artistic (Colored Pencil, Cutout, Dry Brush, Film Grain, Fresco, Neon Glow, Paint Daubs, Palette Knife, Plastic Wrap, Poster Edges, Rough Pastels, Smudge Stick, Sponge, Underpainting, Watercolor), Blur (Radial Blur, Smart Blur, beside Gaussian Blur), Brush Strokes (Accented Edges, Angled Strokes, Crosshatch, Dark Strokes, Ink Outlines, Spatter, Sprayed Strokes, Sumi-e), Distort (Diffuse Glow, Glass, Ocean Ripple), Pixelate (Color Halftone, Crystallize, Mezzotint, Pointillize), Sketch (Bas Relief, Chalk & Charcoal, Charcoal, Chrome, Conté Crayon, Graphic Pen, Halftone Pattern, Note Paper, Photocopy, Plaster, Reticulation, Stamp, Torn Edges, Water Paper), Stylize (Glowing Edges), Texture (Craquelure, Grain, Mosaic Tiles, Patchwork, Stained Glass, Texturizer) and Video (De-Interlace, NTSC Colors). They stay editable in the Appearance panel and keep their look at any zoom.
- Effect > Effect Gallery: every effect as a thumbnail of the selection, a large preview, and the chosen effect's options. The Effect menu now lists Illustrator effects above and Photoshop effects below.
- Effect > Rasterize as a live effect (resolution, white or transparent background, Add Around Object), and Effect > Document Raster Effects Settings.
- `apply_effect` lists and applies the new effects (`gallery.*`, `blur.radial`, `blur.smart`, `rasterize.raster`).

### Changed

- SVG export writes objects with these effects as images at the document's raster resolution; PDF export already rasterised raster effects there.
- A layer with one of these effects is rendered once per zoom and reused while panning.

## 0.13.0 · 2026-10-07

Reading other people's files, and the last partial rows.

### Added

- Any PDF or PDF-compatible `.ai` opens: one artboard per page with editable paths (fills, strokes, dashes, opacity, blend modes), clipping groups, gradients from axial and radial shadings, images, Type 3 glyphs as paths and point type. Gray, RGB and CMYK colours stay native; ICCBased, Indexed, Separation, DeviceN and Lab convert. Type takes the installed font with the same PostScript name or family, otherwise Helvetica, Times New Roman or Courier New, and is tracked to the width the PDF gave it. The open reports substituted fonts and anything left out.
- The Live Paint Selection tool (Shift+L): select faces and edges, Shift to add or remove, then change their fill, stroke and width from the panels or delete them. Edges are now painted per segment between crossings, and a fill chosen with the whole group selected paints every face.
- The Asset Export panel with File > Export > Collect for Export as Single Asset and as Multiple Assets: rename assets, set scales, suffixes and formats, and export each asset cropped to its art as PNG, JPEG, WebP, SVG or PDF in one ZIP.
- Contextual alternates (calt), with contextual and chaining contextual GSUB lookups now applied for every feature, and the Glyphs panel's alternates row for the selected character.
- `live_paint` with action `edge` takes a `width`; 0 hides the edge.

### Changed

- On Linux the font list includes every folder fontconfig is configured with, so fonts installed outside `/usr/share/fonts` appear in the Character panel and match PDFs.

## 0.12.0 · 2026-10-07

Live objects.

### Added

- Live Paint groups: Object > Live Paint > Make, Merge, Release, Gap Options and Expand. The Live Paint Bucket fills the areas the paths close and Shift-click paints a path's stroke; colours follow their areas when the paths are moved or reshaped, and gap detection closes small openings.
- Pattern editing mode from Object > Pattern > Make, Edit Pattern or a double-click on a pattern swatch, with the Pattern Options panel (tile type, brick offset, size to art or exact size, spacing, overlap, copies, dimming, tile edge) and Done, Save a Copy and Cancel. Brick and hex tiles now repeat as bricks and hexes.
- Image Trace makes a live tracing object that keeps the image: the Image Trace panel with presets, mode, colours or threshold, paths, ignore white, smoothing and preview; five views; Make and Expand, Expand and Release. Three more presets: Silhouettes, Line Art and Technical Drawing.
- The Symbol Shifter, Scruncher, Sizer, Spinner, Stainer, Screener and Styler, with diameter, intensity and the user defined, average and random methods.
- New Brush from the selected art for calligraphic, scatter, art and pattern brushes, Brush Options, Delete Brush and previews drawn from each brush.
- Gradient mesh editing: drag a point's handles to bend the patches, set a point's colour and opacity in the options bar, Shift-click to add lines in the colour already there, Alt-click to remove lines.
- MCP tools `live_paint`, `symbolism`, `gradient_mesh` and `edit_pattern`; `image_trace` makes, retraces, views, expands and releases tracing objects; `group` returns the new group's id. 65 tools.

### Fixed

- Image Trace produced slivers instead of shapes: closed outlines were simplified down to two points.
- The nearest point on a straight segment was found off along the line, so clicking straight edges, Add Anchor Point and the Scissors missed or cut in the wrong place, and anchors added to straight lines gained handles.
- Moving a mesh point moved its handles a second time.
- A pattern whose tile was not at the document origin exported to SVG as an empty fill, and an edited pattern could keep showing its old tile.

## 0.11.0 · 2026-10-07

Paint and selection gaps.

### Added

- Freeform gradients in points and lines modes: Freeform in the Gradient panel lays colour points over each selected object; the Gradient tool adds, moves, spreads and deletes points, and the panel sets a point's colour and spread. They export to SVG and PDF.
- The Color Guide panel: twelve harmony rules around the current colour, tints and shades, warm and cool, and vivid and muted variations, and saving a harmony as a swatch group.
- Live shapes stay editable after drawing: a Shape section in Properties (size, each corner radius and corner type, pie angles, sides, points, radii, line length and angle) and corner widgets on the canvas for rectangles and polygons.
- Magic Wand tolerances for fill colour, stroke colour, stroke weight and opacity, plus blending mode, with Shift to add and Alt to subtract.
- Ctrl-click (Cmd-click) selects the object behind; equal-spacing smart guides; View > Snap to Pixel and Show Corner Widget.
- MCP tools `edit_shape`, `select_similar` and `color_harmony`; freeform fills in `set_paint`; `get_object` reports live shape values. 61 tools.

### Fixed

- Moving or scaling an object with a freeform fill left the colour points behind.
- An agent call that made several changes (a fill and a stroke, say) took several undos; each call is now one step.

## 0.10.0 · 2026-10-07

Type gaps.

### Added

- Threaded text: Type > Threaded Text > Create, Release Selection and Remove Threading; in and out ports with overflow marks; loaded text from the out port into a click, a drag or a closed path; View > Show Text Threads.
- Text wrap: Object > Text Wrap > Make, Release and Options with offset and invert, around any object above area type in its layer.
- Area type in a closed shape flows inside the shape, not just its bounds.
- OpenType features shaped from the font (ligatures, discretionary ligatures, swash, alternates, stylistic sets, titling, ordinals, fractions, slashed zero, case forms, figure styles and positions) in a new section of the Character panel, drawn as the font's own glyphs on the canvas, in outlines, in PDF and in SVG.
- Small Caps from the font's small capitals, or synthesized when it has none.
- Character Styles and Paragraph Styles panels: new from the selection, apply, redefine, delete, rename, override marks and the Normal styles.
- Find Font: the fonts in use, find their type, replace a family and style everywhere.
- MCP tools `text_flow`, `text_style` and `find_font`; `set_text` takes `caps` and `features`; object descriptions report `overflow` and threads. 58 tools.

### Fixed

- The outline of a moved or rotated text box followed its original place.

## 0.9.0 · 2026-10-07

The application and the harness.

### Added

- The application controller: native and in-window menus, the command palette, keyboard shortcuts, workspaces (Essentials, Essentials Classic, Painting, Typography, Layout, Web) and document tabs wiring every subsystem together.
- The `formpath-harness` skill pack for agents drawing through MCP, and `formpath-skillset` for agents changing formpath's code; `.mcp.json`, Codex and Cursor configs, `CLAUDE.md` and `AGENTS.md`.
- CI: typecheck and build, the engine self-check and boot probe, the skill sync check, and desktop builds for macOS (Apple silicon and Intel), Windows and Linux.
- README, the parity scorecard in `docs/PARITY.md`, the wiki under `.docs/wiki`, and the living HASHOUT logs.

## 0.8.0 · 2026-10-07

Agents.

### Added

- The agent bridge in the window: every MCP tool runs against the engine, with one undo step per call, `render` and `inspect` for looking, and consent asked once in the window before any outside agent may draw.
- The plugin host: plugins add commands and draw by calling the same tools agents use.
- The assistant panel, which drives the same tools through the configured language model.
- Help: the manual inside the app, with the plugins dialog and the agent consent prompt.

## 0.7.0 · 2026-10-07

Files.

### Added

- `.fpth` projects: a versioned manifest with the document and its images, saved to the engine's library with conflict copies, or to disk.
- SVG import and export with gradients, clipping, masks, text and symbols; PDF export with a formpath stream so a saved PDF opens back as live artwork.
- PNG, JPEG and WebP export at any scale; Export for Screens across artboards and assets with suffixes and formats; image trace with presets, thresholds and colour counts.
- The home screen with recent projects, Preferences, and the New Document, Open, Export, Settings, Shortcuts and About dialogs.

## 0.6.0 · 2026-10-07

Type.

### Added

- Typing on the canvas with a caret, selection, IME and the clipboard.
- Type, Area Type, Type on a Path and Vertical Type; Character, Paragraph and Glyphs; Find and Replace.
- Bundled Inter and JetBrains Mono, installed fonts through the engine, and glyph outlines through opentype.js for Create Outlines and PDF.

## 0.5.0 · 2026-10-07

Panels.

### Added

- Properties, Transform, Align and Pathfinder; the Layers tree with layer colours, solo, lock, layer options, locate and drag to restack or nest.
- Color in five models, Swatches with global and spot colours, Gradient with stops and midpoints, the colour picker.
- Stroke with dashes, arrowheads and profiles; Transparency with opacity masks; Brushes; Appearance and Graphic Styles.
- Symbols, Artboards, Links, Navigator, Info, History and Actions with recording; dialogs that preview through the engine.

## 0.4.0 · 2026-10-07

Stage, transform and paint tools.

### Added

- The two-canvas stage: pasteboard, artboards, grid, art and isolation on one canvas; rulers, guides, selection marks in the layer colour, the bounding box, smart guides and tool overlays on the other.
- Rotate, Reflect, Scale, Shear, Free Transform with free distort, Reshape, Width, Warp, Twirl, Pucker and Bloat.
- Eyedropper, Gradient with its annotator, Mesh, Live Paint Bucket, Shape Builder, Blend, Symbol Sprayer and Measure.
- The tool rail with flyouts and Edit Toolbar, the Fill and Stroke widget, the options bar, the status bar and document tabs.

## 0.3.0 · 2026-10-07

Selection and drawing tools.

### Added

- Selection, Direct Selection, Group Selection, Magic Wand and Lasso; Hand, Rotate View, Zoom and the Artboard tool.
- Pen, Add and Delete Anchor Point, Anchor Point and Curvature.
- Rectangle, Rounded Rectangle, Ellipse, Polygon, Star, Flare, Line Segment, Arc, Spiral, Rectangular and Polar Grid, with exact sizes on a click.
- Pencil, Smooth, Path Eraser, Join, Paintbrush, Blob Brush, Eraser, Scissors and Knife.

## 0.2.0 · 2026-10-07

Document engine.

### Added

- The document model: artboards, layers and sublayers, groups, paths with absolute anchors and handles, compound paths, clipping groups, type, images, symbol instances, blends, meshes, repeats, envelopes and live shapes, each with an appearance stack of fills, strokes and effects.
- Snapshot history with one step per change and gesture merging; Canvas 2D rendering with a cached path per node; hit testing; point, grid and smart-guide snapping.
- Operations: Pathfinder's ten operations on curves through paper.js, Offset Path to Clean Up, align, distribute, arrange, expand, Recolor.
- The tool registry that the rail, the options bar and the keyboard are built from.

## 0.1.0 · 2026-10-07

Scaffold.

### Added

- The `formpath` and `formpath.bat` dispatchers, one-command installs, and one setup script per task with a `.bat` twin, including `./formpath mcp` and `./formpath agents install|sync`.
- The engine service on 127.0.0.1:8230: the `.fpth` project library with conflict copies, the installed-fonts service, file writes for agents, the MCP endpoint with its tool catalogue and the bridge to the window, the assistant's language model, plugins and sending to NodeMode.
- The frontend toolchain (TypeScript 7, Vite 8 on port 5230 bound to localhost) and the formvis shell base renamed: tokens and component styles, themes, dialogs, menus with native menus on macOS, the dock and panel groups, icons, toasts and the error log.
- The Tauri 2 desktop shell: splash, the engine sidecar on a free loopback port, `.fpth` association, the updater, and the app icon.
