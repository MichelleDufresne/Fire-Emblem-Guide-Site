# Journal storage and recovery

Each game has its own journal. A journal records progress in the guide. It does not read or modify Nintendo Switch save files.

## Transfer to another computer

1. On the original PC, open a game and select **Export** at the bottom of the sidebar. Repeat for the other game if needed.
2. Copy the exported JSON files to the new PC. Keep these files private. They can contain custom names, notes, and plans.
3. Start **Emblem.exe** and choose the matching game. If it already contains progress you want to keep, export that journal first.
4. Choose **Import** and select a JSON file. Check the game and filename in the confirmation dialog. Choose **Import and replace** to continue or **Cancel** to keep the current journal.
5. Check the party and map in Fortune’s Weave or the playthrough list in Three Houses. Reopen the app to verify the transfer before removing any backups.

Import replaces the selected journal in full. It does not merge individual parties or playthroughs. The app rejects files for the other game and unsupported formats. Only import journals from a source you trust.

## What each action affects

| Action | Fortune’s Weave | Three Houses |
| --- | --- | --- |
| Export | Copies parties, notes, growth plans, seed records, and map progress. | Copies every playthrough, including parties, plans, notes, and chapter progress. |
| Import | Restores the journal and its map. A legacy journal without a map leaves the current map intact. | Replaces every playthrough in the current Three Houses journal. |
| Clear progress | Returns to a single empty party and resets the atlas. | Starts a fresh Crimson Flower playthrough. |

**Clear progress** asks for confirmation and clears the selected game’s undo history and previous automatic backup. It leaves the other game, display preferences, and separately exported files alone. Export first if you want a recovery copy.

## Automatic backups

Choose **Save folder** to open the active game’s folder. Windows may redirect Documents to OneDrive.

| Game | Folder under Documents |
| --- | --- |
| Fortune’s Weave | `Fire Emblem/Saves/fortunes-weave/` |
| Three Houses | `Fire Emblem/Saves/three-houses/` |

The current copy is `autosave.json`. After a change, the preceding copy is `autosave.previous.json`. When the local journal is missing, the app checks the current copy and then the previous one. For manual recovery, copy both files to a separate folder before importing either one.

## File format

Version 1 exports use the following fields.

| Field | Value |
| --- | --- |
| `format` | `fire-emblem-journal` |
| `version` | `1` |
| `game` | `fortunes-weave` or `three-houses` |
| `savedAt` | UTC timestamp in ISO 8601 format |
| `payload.journal` | The selected game’s journal, including `runs` for Three Houses |
| `payload.map` | Fortune’s Weave atlas data or `null` for an unused atlas |

## Development shortcuts

For the development build, keep `desktop-app/` and `dist/` beside each other. After moving the project, run `./scripts/install-shortcuts.ps1` in PowerShell from the project root to recreate the shortcuts. The portable release runs directly from its executable.
