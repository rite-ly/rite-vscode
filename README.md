# Rite Language Server

Language support for `.rite.yaml` ceremony files from the [Rite](https://github.com/rite-ly/rite) project.

## Features

- Diagnostics (errors and warnings)
- Hover information
- Completions
- A live script preview: **Rite: Open Script Preview to the Side** (also in the editor title bar) shows the printable script `rite script` makes from the open ceremony, and follows unsaved edits. While the ceremony does not resolve, the preview keeps the last script that did, under a banner listing the errors.
- Dry runs, also in the editor title bar's run menu. Both save the file and run `rite run --dry-run` on it in a terminal that stays open after the run. **Rite: Dry-Run Ceremony** answers the prompts itself, for a quick check that the ceremony runs end to end. **Rite: Dry-Run Ceremony Interactively** opens the terminal interface, where you answer each prompt as the people at the ceremony will. Dry runs write their transcript and the ceremony's outputs under `rite-dry-runs` in the system temporary directory, never beside the ceremony. The terminal shows the run's directory at the end.

The language server attaches only to `*.rite.yaml` files, so unrelated YAML documents are untouched.

## Requirements

The extension ships with a bundled `rite-ls` binary for the following platforms:

- macOS (Apple Silicon; Intel macOS is not supported)
- Linux (x64 and ARM64)
- Windows (x64)

The script preview and the dry run use the `rite` command line, which is not bundled: they run the version the ceremony will run with. They need `rite` 0.9.0 or newer, on `PATH` or set in `rite.cli.path`; see [Installation](https://github.com/rite-ly/rite#installation). The other features work without it.

## Settings

| Setting | Description |
|---|---|
| `rite.server.path` | Absolute path to a custom `rite-ls` binary. Leave empty to use the bundled one. |
| `rite.cli.path` | Path to the `rite` command line, used by the script preview and the dry run. Leave empty to use `rite` on `PATH`. |
| `rite.trace.server` | Log LSP traffic to the **Rite Language Server** output channel (`off` / `messages` / `verbose`). |

Changes to `rite.server.path` restart the language server automatically; no window reload required.

Need to restart the server manually? Run **Rite: Restart Language Server** from the Command Palette.

## License

The extension code is licensed under [MIT](LICENSE).
The bundled `rite-ls` binary is part of the [Rite](https://ritely.io) project and is distributed under its own license.
