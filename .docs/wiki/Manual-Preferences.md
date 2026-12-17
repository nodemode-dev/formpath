# Manual: Preferences

Edit, **Preferences...** (Ctrl+K). The pages sit in a rail on the left and each folds under its heading. Labels are the ones `frontend/src/ui/app-dialogs.ts` shows.

| Page | Group | Settings |
|---|---|---|
| General | Startup | Show the Home screen at launch · Show the Home screen when the last document closes · the applications menu entry (Linux AppImage only) |
| General | Transform | Keyboard increment (pt) · Scale strokes and effects · Scale corners · Use preview bounds |
| General | Features | Show generative features (off hides every generative command and panel) |
| General | Reset | Reset All Preferences... (documents and the library are kept; formpath reloads) |
| Interface | Theme | 26 themes, Accent, Accent intensity. Theme and accent are shared with NodeMode and formvis on this device. |
| Interface | Interface Size | Size, with a custom value (50% to 200%) |
| Interface | Language | 26 languages; formpath reloads in the chosen one |
| Workspace | Panels | Lock workspace · Show the side column as icons in a narrow window |
| Tools | Selection and Snapping | Snapping tolerance (screen px) · Smart Guides construction angles · Anchor/Path Labels · Measurement Labels · Object Highlighting · Spacing Guides · Anchor point and handle display size |
| Tools | Zoom and Scroll | Zoom with the scroll wheel (off: the wheel scrolls and Ctrl, Cmd or Alt with it zooms) |
| File Handling | Opening and Recovery | Reopen the documents that were open when formpath closed · Keep recovery data, within |
| File Handling | Color Management | RGB working space · CMYK working space · Rendering intent · Use black point compensation · When an opened file has its own CMYK profile |
| File Handling | Library | Library folder · Move my projects there · Use this folder |
| History & Cache | History | Undo steps kept (10 to 1000) |
| Units & Rulers | Rulers | Default units for new documents (a document keeps its own, set in Document Setup) |
| Guides & Grid | Guides, Grid, Transparency | Guide color · Grid color, Gridline every (pt), Subdivisions, Grids in back · Transparency grid size and colours |
| Plugins | Connected Apps | NodeMode address (for File, Send to NodeMode) |
| Plugins | Prompts | Use the Assistant · Provider · Name · Address · Model (and the list of models) · API key · The model reads images |
| Plugins | Outside Agents | Outside agents (MCP): Ask each time, Allowed or Blocked |
| Plugins | Agent Programs | The path of each agent program (Claude Code, Codex, OpenCode, Grok Build, Cursor, Antigravity, Ollama), for one that is installed but not found |

Providers on the Prompts group: OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio, or your own OpenAI-compatible service. Each key is kept in the system keychain, or without one in an encrypted file only you can read, never in a project or settings file. On Android the keys are sealed with a key the Android Keystore protects.

Related: [[User-Manual]] · [[Manual-Assistant-and-Agents]]
