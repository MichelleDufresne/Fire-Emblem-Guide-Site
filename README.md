# Fire Emblem Guide Site

A Windows desktop app for planning a **Fire Emblem: Fortune’s Weave** or **Fire Emblem: Three Houses** playthrough. Keep a party roster, compare class changes, and track progress in a separate journal for each game.

**[Download the Windows app](../../releases/latest)** · [Transfer a journal](Saves.md) · [Build from source](#build-from-source)

## At a glance

| Item | Details |
| --- | --- |
| Platform | Windows x64 with Microsoft Edge WebView2 Runtime |
| Distribution | One self-contained executable in the Windows release ZIP |
| Offline use | Maps, guides, portraits, and planning tools are bundled with the app. External reference links require a connection. |
| Storage | Local journals with JSON import, export, and automatic backups |

## Getting started

1. Download **Fire-Emblem-Guide-Site-1.3.0-win-x64.zip** from [Releases](../../releases/latest).
2. Extract the ZIP and double-click **Emblem.exe**. The Windows package includes the .NET runtime. If prompted, install the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).
3. Select a game at the top of the window. For Fortune’s Weave, choose **Add character** to start a party. For Three Houses, choose **New playthrough** to select a route.

### Sound and navigation

Use the slider beside **Redo** to adjust sound effects for Fortune’s Weave and game switches. The volume starts at 70%. Click the percentage to test the button sound or the speaker to mute and restore the previous level. Both sound preferences stay on the device, separate from journals.

Buttons sound when you press the mouse button, Enter or Space. A mouse click still takes effect on release. Touch controls wait for a tap so scrolling stays silent. Hovering, moving keyboard focus and adjusting the slider are silent. Turning off animation effects in Windows reduces motion in the app.

In Fortune’s Weave, use **↑** and **↓** to move through the sidebar or preview classes and mounts. Press **Enter** to select an option or **Esc** to close the picker without applying the preview.

Fortune’s Weave remembers which sidebar sections, linked party plans and growth plan groups you left open on this device, even when the active plan is inside a collapsed group.

### Find materials and plan supply runs

In **Map → Materials**, search by item or place and filter by material type or source. The current route determines the locations. **Locate** focuses one point and **Fit all** shows the matching locations together. Choose a place name to open its details.

Open **Theodora’s Supplies** directly below **Map** in the sidebar to see all 14 requests. Filter by starting chapter or show incomplete requests. Choose a request to see the quantity, deadline and sources, including other supplies available at the same spot. **Track** keeps the sources highlighted after you close the details. The [quest list in Anna’s Notebook](https://annasnotebook.net/route/quests/) supplies Chinese search aliases for these 14 materials.

The guide and **Map** remember their own searches, filters, selections, scroll positions and map views. **Back to map** returns to your previous atlas view. The **Supplies** tab in the atlas shares quest progress and tracking with the guide. **Clear filters** in the guide shows the full list without changing your progress.

Gathering weights describe relative frequency within a pool. Chapter filters use the starting chapter of each request. They do not indicate when roads open.

### Organize growth plans in Fortune’s Weave

Choose **Group** beside **Growth plans** in the sidebar. In a narrow window, use the folder with a plus sign. Name the group and select any plans you want to move into it. You can also start with an empty group.

Drag a plan by its handle onto a group, or right-click a plan and choose **Move to group**. Use the pencil to rename a group or change its members. Deleting a group returns its plans to **Ungrouped** and preserves party links. Journal exports include your groups.

## Features

| Game | Planning | Reference and progress |
| --- | --- | --- |
| Fortune’s Weave | Link parties to growth plans, compare classes and mounts, record level gains, and estimate license needs. | Look up recruitment conditions, search the map, mark locations, and track quests and field notes. |
| Three Houses | Manage several playthroughs, plan certifications, and track class changes and seal requirements. | Follow route-specific chapters and Cindered Shadows, review battle maps, and bookmark reference entries. |

In Fortune’s Weave, open **Recruitment** and select **5 years later** under **All portraits** to switch the entire roster. Expand a character to switch just their portrait. **Original** restores the early appearance. The guide keeps the original portrait for characters without a separate later image.

## Moving to another PC

Use **Export** in each game and transfer the JSON files separately from the application. Open the same game on the new PC, choose **Import**, review the filename and game, and select **Import and replace**. Check your parties or playthroughs before clearing the old copy.

**Clear progress** resets only the selected game. It also removes that game’s previous automatic backup. Keep an exported copy if you may need to restore it. See [Journal storage and recovery](Saves.md) for the exact scope.

## Architecture

| Component | Implementation |
| --- | --- |
| Desktop host | C# and .NET 9 Windows Forms manage the window, game selection, local resources, and file access. |
| Interface | WebView2 renders the bundled HTML, CSS, and JavaScript inside the desktop window. No server is required. |
| Calculations | A WebAssembly module and a worker handle growth calculations and seed searches. |
| Data | Local catalogs provide the map, recruitment, class, and battle records. |

## Build from source

Use Windows x64, the .NET 9 SDK, and the WebView2 Runtime. The project includes the compiled guide data. Building the app does not require regenerating the catalogs.

### Portable executable

```powershell
dotnet publish desktop/Emblem.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o release
.\release\Emblem.exe
```

The single-file build embeds the guide and extracts its resources locally at launch. Copy only `Emblem.exe` to move the application. Progress stays in the Windows user profile.

### Development and checks

With Node.js 24 and the .NET 9 SDK installed, run the following commands from the repository root.

```powershell
npm run check
npm run build:desktop
npm start
```

The development executable reads the adjacent `dist/` directory. The checks cover module syntax, guide records, asset references, growth calculations, map interactions, playthroughs, and journal import and reset.

## Repository structure

| Path | Contents |
| --- | --- |
| [desktop/](desktop/) | Windows application, WebView2 integration, and autosave handling |
| [dist/](dist/) | Interface modules, local catalogs, images, and growth engine |
| [dist/features/](dist/features/) | Party, growth, recruitment, mount, and atlas features |
| [dist/three-houses/](dist/three-houses/) | Campaign model, planner, and reference data |
| [scripts/](scripts/) | Checks, shortcut setup, and optional catalog generation tools |

The optional map, mount, and recruitment generators accept a source directory as their first argument. Raw source snapshots are separate from the repository. The packaged catalogs are sufficient for normal use, builds, and tests.

## Data sources and credits

Fortune’s Weave DLC portraits and later appearances come from [Fire Emblem Wiki](https://fireemblemwiki.org/wiki/Jurah#Gallery). The guide uses the five-year references for [Troy](https://annasnotebook.net/en/characters/troy/) and [Maxim](https://annasnotebook.net/en/characters/jester/) from Anna’s Notebook. The [asset manifest](dist/recruitment/assets.json) lists the individual image sources.

The Fortune’s Weave growth engine and data identify [Fire Emblem Tools](https://fireemblem.top/growth-seed) as their source. The guide also draws on [Anna’s Notebook](https://annasnotebook.net/) and [Yupha’s Temple](https://yuphastemple.com/). Three Houses references include [FE3H.com](https://www.fe3h.com/), [Fedatamine](https://houses.fedatamine.com/), [Fire Emblem Wiki](https://fireemblemwiki.org/), and [Fire Emblem Archives](https://fireemblemarchives.com/).

This is an unofficial fan project. Fire Emblem names, artwork, and third-party materials belong to their respective owners.
