# Times Tables Tracker

A free web app for tracking Year 5 times tables quizzes.

**Open the app:** https://ashley-pettit.github.io/times-tables-tracker/

## What it does

- Tracks four quiz levels: 0-5, 0-10, 0-12 and 0-15 times tables.
- Flags each student as At risk, On track or High performing from their latest score.
- Shows the class on a 16 x 16 times table grid, one outlined square per quiz level.
- Suggests a next step for each student, linked to Australian Curriculum v9 codes.
- Exports results to Excel, and includes a blank Excel tracker with the same logic.
- Share button with a link preview image and QR code, plus a private link to move a class to another device.

## Privacy

Student names and scores are stored only in the browser on the teacher's device (localStorage).
Nothing is sent to a server. Use Settings to back up, restore or delete the data.

## Defaults

| Level | Usually out of | At risk below | High performing from | V9 anchor |
|-------|----------------|---------------|----------------------|-----------|
| 0-5   | 50             | 80%           | 96%                  | AC9M3A03  |
| 0-10  | 50             | 70%           | 94%                  | AC9M4A02  |
| 0-12  | 50             | 60%           | 90%                  | AC9M5A01, AC9M5N06 |
| 0-15  | 40             | off           | 85%                  | AC9M5N02 (extension) |

All of these can be changed in Settings.

## Tech

Plain HTML, CSS and JavaScript. No build step, no accounts, no tracking.
Fonts (Gabarito, Figtree) and libraries (SheetJS, qrcode-generator) are bundled in the repo.

Curriculum summaries are based on the Australian Curriculum v9.0, (c) ACARA, CC BY 4.0.
