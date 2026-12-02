# Installation and testing

Follow the installation steps in the root README. For an upgrade, export a backup from the dashboard first, then replace files in the existing folder and reload the extension.

## Browser smoke test

1. Scan a job advertisement with a deadline and a list of documents.
2. Verify the date, edit a suggested requirement and select an optional item if needed.
3. Save and open the dashboard. Verify the checklist persists after reopening.
4. Test an advertisement without document requirements and confirm manual checklist entry still works.
5. Run the 60-second alarm test with the popup closed. Test restart and missed-reminder recovery separately.
6. Export a backup and verify it contains the saved checklist.

The parser tests do not substitute for these browser tests.
