# Manual: type

Type in formpath stays live text until you outline it, and outlines through the font's real glyph outlines. The long form is "Type" in `docs/MANUAL.md`.

## Making type

- **Type** (T): click for point type, drag for area type. Type on a Path, Area Type, Vertical Type, Vertical Area Type and Vertical Type on a Path share its slot.
- **Glyph Touch Tool** (Shift+T): click a character to put a box around it, then move, scale or turn that one character while the text stays editable.
- Type, **Convert Point and Area Type** switches the selected text between the two. Type, **Type Orientation**: Horizontal or Vertical.
- Type on a path: select it to see three brackets; drag the start or end bracket to move where the type runs, the middle one to flip it. Type, **Type on a Path**: Rainbow, Skew, 3D Ribbon, Stair Step, Gravity, and Type on a Path Options....

## Setting type

- **Character** (Type menu, Ctrl+T): font family and style, size, leading, kerning, tracking, horizontal and vertical scale, baseline shift, rotation, and OpenType at the foot (figure style, position, stylistic sets, ligatures and alternates). Installed variable fonts show "(Variable)" and their axes.
- **Paragraph** (Alt+Ctrl+T): alignment, indents, space before and after, Hyphenate. Type, **Hyphenation...** and **Justification...** set the details.
- **Character Styles** and **Paragraph Styles**: make a style from selected type with the plus, apply it with a click.
- **Glyphs**: every glyph of the font, inserted at the cursor with a double-click.
- **Tabs** (Type or Window): left, centre, right or decimal stops on a ruler.
- **Area Type Options...**: rows, columns, inset and first baseline.

## Threading and wrap

- **Threaded text**: when area type overflows, its out port shows a red plus. Click it, then click or drag to make another frame the text flows into. Type, **Threaded Text**: Create, Release Selection and Remove Threading.
- **Text wrap**: select an object above area type and choose Object, **Text Wrap**, Make; Text Wrap Options... sets the offset; Release removes it.

## Finishing

- Type, **Create Outlines** turns type into a compound path; type in several colours becomes a group with one for each run of letters painted alike. The menu shows Shift+Ctrl+O for it, which is the same key as File, Open from Disk...; see [[Troubleshooting]].
- Type, **Change Case**: UPPERCASE, lowercase, Title Case, Sentence case.
- Type, **Find Font...** lists the document's fonts and replaces one with another; **Find and Replace...** searches the text.
- Type, **Font Match** (shown when generative features are on) finds the font of outlined type or of text in a placed image and makes it live type again.
- **Spelling**: Edit, **Spelling**, Auto Spell Check, Check Spelling... (Ctrl+I) and Edit Custom Dictionary....

## Fonts

formpath lists the fonts installed on the computer through the engine. A missing font is drawn with Inter until the font is installed; restart formpath after installing it. PDF export embeds the fonts as live, searchable text, and File, **Package...** copies the fonts a document uses.

Related: [[User-Manual]] · [[Manual-Files-and-Export]]
