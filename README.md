# SMS Board

SMS Board is a local web workspace for designing and documenting architecture using **Service as Module and Submodule (SMS)**. Model services, decompose them into modules, and record the contracts and scenarios that connect them.

## Run locally

Open a terminal in the project directory and start a static server with Python 3.

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/) in a modern browser. The repository includes the JavaScript libraries needed at runtime. Use a different port if needed. The browser keeps a separate workspace for each origin, including its port. Press Ctrl+C in the terminal to stop the server.

## Import the project documentation

Choose **Import**, select [sms-board.json](sms-board.json), and confirm **Open board**. The project documentation opens as a separate board. Ctrl-click the **SMS Board** module to see the components. Under **Scenarios**, follow the contract links in the export and restoration scenario.

To try a service integration, choose **Scenarios → Open payment example**. It follows an order through a timeout, a delayed confirmation, and a duplicate event.

## Document an architecture

| Element | Document |
| --- | --- |
| Main module | A service boundary, its responsibilities, department, and data. A board can contain several main modules. |
| Submodule | A responsibility within a service that is useful to discuss separately. |
| Part | A component inside a module that has its own description. Select the parent module and choose **Part**, or use its context menu. Parts appear in the tree and diagram and can participate in contracts. |
| Contract | The two participants (modules or parts), template, version, status, exchange format, and failure behavior. Each pair can have several contracts. Open a contract to see where it is used. |
| Scenario | An optional overview and an ordered list of steps. Every step references a contract. The diagram highlights the participants and shows step numbers. |

1. Create a board using **+** next to the board picker. Add your main modules and submodules. Use the **Department** dropdown to assign a module to a department from **Team**. Options show the full path. New submodules start with their parent's assignment. You can pick a different department or **No department**.
2. Write module README files, contract details, and scenario overviews or steps in Markdown with live preview. Attach PNG, JPEG, WebP, GIF, MP4, WebM, or Ogg files up to 2 MB each. Use Markdown image syntax with a direct HTTPS video URL to embed a hosted video.
3. Create contracts from the **Add** menu or a module's context menu. Select any number of **Previous in chains** and **Next in chains** contracts to reuse a contract across paths. Built-in templates cover HTTP API, events, RPC, database tables, and freeform contracts. Use **Contract templates → New template** for workspace templates.
4. Open **Scenarios → New scenario** to add and reorder steps. Open a step's contract or return through **Used in** in the contract details.

Contracts are drawn as dashed, undirected links. By default several contracts between the same visible modules share a line. Click its count to open the corresponding groups in the contract panel. For separate lines, use **View settings** in the current view. In the expandable diagram, the settings also let you show all contracts. Right-click a contract card for its open, edit, and delete actions.

## Navigate the board

| Control | Action |
| --- | --- |
| Expandable diagram | Ctrl-click a module on the canvas or double-click it in the sidebar to toggle its branch. Expanded branches and the active diagram view are saved per board. |
| Double-click a block on the canvas | Open the selected block in the full-screen right panel. |
| Full diagram | Show all branches except modules deliberately hidden from the canvas. |
| Single-module diagram | Focus a module and its immediate children. Click a child to focus it, or use the back arrow to return to its parent. |
| Sidebar chevron | Expand or collapse the module's children in the sidebar. |
| Drag a sidebar row | Reorder siblings. The sidebar context menu also offers move up and down. |
| Right-click on the canvas | Place a module at the clicked position or hide and reveal individual modules through the submenus. |
| Mouse wheel | Zoom around the pointer. Click the percentage to fit the diagram. |
| WASD or arrow keys | Pan the diagram. |
| Ctrl + plus or minus | Zoom in or out. |
| Shift + WASD or arrows | Select the previous or next sibling in sidebar order, wrapping at both ends. |
| Ctrl + W, A, Up, or Left | Select the parent. |
| Ctrl + S, D, Down, or Right | Select the first child. |
| C or R | Focus Contracts or README. Press again in the inspector to create a contract or edit the README. |
| Backtick | Open or close view settings. |
| Esc | Clear the selection and scenario highlight on the board, or close an open dialog. |
| Delete | Open a confirmation to delete the selected module or part. |

Open **Keyboard shortcuts** in the header to expand the description of any shortcut. Modules linked to the active selection have amber outlines. A hidden participant is represented by its nearest visible ancestor. Theme and interface language are available in the header.

Each side panel can collapse or open full screen using its own controls. To restore a collapsed panel, use its button above the canvas. Drag the divider to adjust the width of a panel next to the canvas. With the divider focused, use the left and right arrow keys. Esc exits panel full screen.

Open README or contract text full screen from the inspector. Markdown forms can expand the editor or the live preview independently. Press Esc to return from a full-screen editor to the form. In nested dialogs, **Cancel** returns to the previous dialog with its draft intact. Clicking the backdrop closes the dialog.

The full-screen editor shows line numbers. Use **Quote** in a Markdown editor to copy an excerpt from a contract or README with a link back to its source. The quote preserves the excerpt as inserted. The ZIP export converts source links to relative Markdown links.

Use fenced Markdown blocks marked `json`, `jsonc`, or `python` for syntax highlighting. The preview and saved documents adapt their code colors to the active theme.

## Team, Kanban, and AI

- **Team** holds departments, subdepartments, and members. Each department gets a team lead whose name and profile you can edit. Members can be people or AI agents and can have an avatar, role, description, and contacts. Enter one contact per line. Use `Label | URL` to give a link a display name. Deleting a member clears their task assignments. When deleting the department lead, select a successor or create one if the lead is the only member. Deleting a department clears its module and member assignments. Its immediate subdepartments move up one level.
- **Kanban** tracks tasks for the active board. Architecture tasks can optionally link to one module. Contract tasks link to exactly two modules. Implementation tasks link to one or more modules or contracts. Assign tasks using the Team directory. Drag cards between columns or edit their status. Linked objects carry status badges on the diagram.
- **AI** accepts a full OpenAI-compatible Chat Completions URL, a model name, and an API key if the provider requires one. Use HTTPS for remote providers and make sure the provider allows requests from the board's origin via CORS. Enter the key in the dedicated field. It lives in memory until the page reloads. Running the queue sends the board's text and the task prompt to the selected provider.
- AI jobs can create or edit contracts, add submodules, create or edit scenarios, or propose an architecture. Each job has its own inputs and prompt. Jobs execute sequentially, with one request per item. Preview a result and apply it individually. Architecture proposals add modules, contracts, and scenarios to the active board.

## Store and exchange boards

Changes save to browser storage. Export a JSON copy for backup, transfer, or use with the **AI prompt** template. Import creates a separate board. Team records, workspace templates, and provider settings belong to the browser workspace. Board JSON contains the board's tasks and embeds Markdown attachments as Base64.

Choose **Export → Documentation ZIP** for an archive with `board.json`, an index, linked Markdown documents, and binary attachments. Embedded video files appear as links in exported Markdown. To recover a board from a ZIP, extract and import `board.json`.

| JSON field | Contents |
| --- | --- |
| `schemaVersion`, `title` | Format version `1` and the board title. |
| `modules` | Nodes with stable IDs, parent IDs, Markdown descriptions, and coordinates. A root's `parentId` is `null`. A node with `kind: "part"` belongs to a module and is a leaf. An assigned department has a `departmentId`, with its exported path stored in `owner` for compatibility. |
| `contracts` | The two participants are kept in `sourceId` and `targetId` for compatibility. These fields define an unordered pair. The optional `nextContractIds` array lists successor contracts. Import accepts the legacy `nextContractId` field. Contract kinds include `http`, `event`, `rpc`, `database`, and `custom`. |
| `scenarios` | An ordered list of steps, each with a `contractId` and Markdown `description`. |
| `images`, `readmeImages`, `media` | Canvas images, module README attachments, and contract or scenario attachments. Markdown uses `attachment:<id>` to reference embedded files. |
| `tasks` | Kanban status, assignee, and module or contract links for the board. |

## Project layout

- `index.html`, `styles.css`, and `app.js` implement the canvas, inspectors, and editors.
- `model.js` validates board data. `workspace.js` manages browser storage.
- `documentation.js` writes JSON and ZIP exports. `prompt.js` provides AI documentation prompts.
- `work-tools.js` implements Team and Kanban. `ai-tools.js` executes AI jobs and validates proposals.
- `i18n.js` and `motion.js` handle localization and animations. `vendor/` contains markdown-it, fflate, and Prism with their licenses.
