# Times Tables Tracker

A free gradebook for Year 5 times tables quizzes.

**Open the app:** https://ashley-pettit.github.io/times-tables-tracker/

## What it does

- **Overview:** headline numbers, results by quiz level, and lists of students who need attention or are high performing.
- **Gradebook:** students down the side, quizzes across the top. Type scores straight into the grid, move with Enter, Tab and the arrow keys, or paste a column from Excel.
- **Gradebook (All levels):** every student's latest result per level, filter by status, sort, and open any student for their full history and next step.
- **Enter scores:** a quick list for a whole quiz. Each student gets a score or an Away button.
- **Reports & export:** printable class report (or PDF), Excel workbook, CSV, blank Excel tracker, backup and restore.
- **Settings:** several classes per device, flag cut-offs, data and privacy.
- **Share:** link preview image, QR code, and a private link to move a class to another device.
- Opens with demo data on. Switch it off (banner, sidebar or More) to start your own class.
- Global student search (Ctrl K or /), sortable columns, avatars and trend indicators.
- **Poppy:** a dog in a mint and blue name collar who wanders beside the page heading. Click her for a trick, or switch her off in the sidebar (More on a phone).
- Undo for deletes and pastes. Works on phones, tablets and desktops, in light and dark mode.

## Quiz levels and default flags

| Level | Usually out of | At risk below | High performing from | V9 anchor |
|-------|----------------|---------------|----------------------|-----------|
| 0-5   | 50             | 80%           | 96%                  | AC9M3A03  |
| 0-10  | 50             | 70%           | 94%                  | AC9M4A02  |
| 0-12  | 50             | 60%           | 90%                  | AC9M5A01, AC9M5N06 |
| 0-15  | 40             | off           | 85%                  | AC9M5N02 (extension) |

Flags use each student's latest score. Overall status is At risk if at risk at any level, High performing if strong on 0-12 or 0-15 with no risk flags, otherwise On track. Cut-offs can be changed in Settings.

## Privacy

Student names and scores are stored only in the browser on the teacher's device (localStorage). Nothing is sent to a server, and there are no accounts or tracking.

## Tech

Plain HTML, CSS and JavaScript with no build step. Fonts (Figtree, Gabarito) and libraries (SheetJS, qrcode-generator) are bundled in the repo.

Curriculum summaries are based on the Australian Curriculum v9.0, (c) ACARA, CC BY 4.0.
