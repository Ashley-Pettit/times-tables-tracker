# Times Tables Tracker

A free gradebook for Year 5 times tables quizzes. Type in the scores and it shows you who needs help and who's flying.

## Get started

There's nothing to install and no account to make.

1. [Open the app](https://ashley-pettit.github.io/times-tables-tracker/).
2. Have a play. It opens with a made-up class so you can see how it works.
3. Switch the demo data off (the banner at the top) and start your own class.
4. Print a quiz from **Make a quiz**. The second page has the answers.
5. Type scores straight into the **Gradebook**, or paste a column from Excel.

**Want it on your phone like a normal app?** Open the link on your phone. On iPhone, tap **Share**, then **Add to Home Screen**. On Android, open the browser menu and tap **Add to Home screen**.

**Prefer Excel?** [Download the spreadsheet version](https://github.com/Ashley-Pettit/times-tables-tracker/raw/main/Year-5-Multiplication-Quiz-Tracker.xlsx).

## Is it private?

Yes. Names and scores stay in the browser on your own device. Nothing is sent anywhere. That also means nobody else has a copy, so take a backup every couple of weeks from **Reports & export**, and always before the holidays.

**On an iPhone or iPad, use the Home Screen app.** Safari can clear a website's data if you haven't opened it for a week or so. The Home Screen app keeps its own, and starts empty, so bring your class across with a backup.

## Ask Claude to help

Paste one of these into [Claude](https://claude.ai) (or another AI):

- "Read https://github.com/Ashley-Pettit/times-tables-tracker and show me how to set up my class, one step at a time."
- "Here are my class results. Which times tables should we practise next week, and what are three quick warm-up games for them?"
- "Write a friendly note to parents about practising the 7 and 8 times tables at home."

**Before you share results with an AI, take the students' names out.** Use numbers or initials instead, and check your school's rules.

---

# The nerdy bit

Everything below is for people who want to know how it works or change it.

## Everything it does

- **Overview:** headline numbers, results by quiz level, and lists of students who need attention or are high performing.
- **Gradebook:** students down the side, quizzes across the top. Type scores straight into the grid, move with Enter, Tab and the arrow keys, or paste a column from Excel.
- **Gradebook (All levels):** every student's latest result per level, filter by status, sort, and open any student for their full history and next step.
- **Enter scores:** a quick list for a whole quiz. Each student gets a score or an Away button.
- **Make a quiz:** a printable quiz sheet for any level with a matching answer page, with division if you want it.
- **Reports & export:** printable class report (or PDF), Excel workbook, CSV, blank Excel tracker, backup and restore.
- **Settings:** several classes per device, flag cut-offs, data and privacy.
- **Share:** link preview image, QR code, and a private link to move a class to another device.
- Opens with demo data on. Switch it off (banner, sidebar or More) to start your own class.
- Global student search (Ctrl K or /), sortable columns, avatars and trend indicators.
- **Poppy:** a dog in a mint and blue name collar who wanders beside the page heading. Click her for a trick, or switch her off in the sidebar (More on a phone).
- Undo for deletes and pastes. Works on phones, tablets and desktops.
- Half-typed quizzes are kept, so a refresh or a locked phone doesn't lose them. Two open tabs stay in step.
- Opens with no internet once it has been opened before (`sw.js`).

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

Plain HTML, CSS and JavaScript with no build step. The version stamp is in `version.js`, `index.html` and `styles.css`: change all three together. The site is published from the `gh-pages` branch, so push `main` there as well. Fonts (Figtree, Gabarito) and libraries (SheetJS, qrcode-generator) are bundled in the repo.

Curriculum summaries are based on the Australian Curriculum v9.0, (c) ACARA, CC BY 4.0.
