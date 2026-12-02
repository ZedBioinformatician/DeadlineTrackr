# DeadlineTrackr

**Detect. Organize. Apply on time.**

DeadlineTrackr is a Chrome Manifest V3 extension for detecting application deadlines, organizing application requirements and scheduling desktop reminders.

## Features

- On-demand deadline and document detection from visible webpage text.
- Editable checklist suggestions, with optional documents identified when possible.
- Application dashboard, manual entry, sorting and filters.
- Local reminder scheduling, missed-reminder recovery and diagnostic tests.
- JSON backup export and import.

## Getting started

1. Extract the release archive.
2. Open `chrome://extensions` and enable Developer mode.
3. Select **Load unpacked** and choose the folder containing `manifest.json`.
4. Open an HTTP(S) opportunity page and select **Scan this page** in the extension.
5. Verify the deadline and checklist, select a reminder and save.

For upgrades, back up your data and replace files in the existing installation folder before selecting **Reload**. Do not uninstall the extension.

## Development

No build step or external API is required. The extension uses JavaScript, HTML, CSS and Chrome APIs. Run `node tests/requirements.test.js` to test requirement extraction.

| File | Purpose |
| --- | --- |
| `manifest.json` | Extension configuration and permissions |
| `popup.*` | Scan and review interface |
| `dashboard.*` | Application management |
| `background.js` | Alarms and notifications |
| `utils/` | Date and requirement parsing |
| `content/` | On-demand page scanning |

## Privacy and limitations

Data is stored locally in the Chrome profile. Page scanning is initiated by the user; no external server is used. Backups contain personal application data. Detection is heuristic and may miss unusual requirements or misclassify optional items. Review all suggestions against the original advertisement. Chrome must be able to run to deliver notifications; recovery is best effort and desktop settings can suppress alerts. Scheduled delivery requires browser testing.

See [installation and testing](docs/INSTALLATION.md) and [changelog](CHANGELOG.md).
