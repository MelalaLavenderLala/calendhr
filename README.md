# Calendhr

A cozy week calendar for after-school online classes: a native Mac app (macOS 14 or later) and a website
with the same calendar. Sign in on both and they show the same classes.

## Using it
- **Add a class**: click a time slot (1 hour), drag across slots for an exact length, or press ⌘N.
  Typing the name of a class you already have fills in its color and links.
  Click anywhere outside the editor to save and close it (Esc cancels).
- **Move**: drag a class to another day or time. It snaps to 15 minutes. While you drag, the class turns
  see-through over a dashed outline of where it will land, with a tag showing the new day, time and length.
- **Change the length**: drag a class's bottom edge.
- **Late classes**: a class can end after midnight (pick an end time like 12:30 AM). The part after
  midnight shows at the top of the next day.
- **Taller or shorter hours**: the two buttons next to the arrows, a pinch on the trackpad, or ⌘= and ⌘−
  (⌘0 goes back to normal). Short classes always get enough room to read.
- **Exact Times** (ruler button, ⇧⌘E): blocks keep their size, and a bracket in each class's color runs
  from its exact start to its exact end, on a quarter-hour grid. Classes that overlap get a ⚠ mark and a
  brick bar in the day's margin, and the top says how many overlaps the week has.
- **Weekly classes**: turn on *Repeat every week* and pick the days. When you move, resize or delete one,
  Calendhr asks whether you mean just that day or every week.
- **Details**: click a class for its time, links (Join, Copy) and notes. E edits it, Delete removes it.
- **Undo**: ⌘Z, or the Undo button in the message at the bottom.
- **Up next** (sidebar and menu bar): your next class, with a big Join button. It says "Live now" during class.
- **My classes**: hide a class with the eye button; right-click a class to change its color everywhere.
- **Go**: ⌘T this week, ⌘[ and ⌘] previous and next week, or click a day in the month.

## Homework, starting soon, importing, widget

- **Homework**: add it with + under Homework in the sidebar, or type it into a class's details (it's then due at the next class). Click the circle to check it off. Homework syncs along with your classes.
- **Starting soon**: from ten minutes before a class until ten minutes in, a band over the calendar shows the class with its Join button.
- **Import a calendar**: File → Import Calendar… on the Mac (a .ics file or a calendar link, such as Google Calendar's “Secret address in iCal format”), or Settings → Your classes → Import Calendar… on the website (a .ics file). You pick which classes to add; all-day events and past events are left out.
- **Widget** (Mac): right-click the desktop → Edit Widgets, search for Calendhr. It shows your next class with Join, what's later, and homework that's due.

## Settings (⌘, or the Settings button at the bottom of the sidebar)
One page you can scroll through; the tabs on the left jump to each section.
- **Account**: sign in (or create an account) to sync your classes with the website and other Macs.
  The first sign-in keeps the classes from both sides. Signing out keeps your classes on this Mac.
- **General**: Appearance (light, dark or match your Mac), a Theme that changes the whole look, fonts and shapes included (Paper, Notebook, Typewriter, Studio or Library), an Accent color from a color wheel, week starts Sunday or Monday, menu bar icon.
- **Class colors**: pick one of eight, or the rainbow circle at the end opens a color wheel for any color (in the class editor, or right-click a class in the Classes list on the Mac, or click its color dot on the website).
- **Calendar**: hour height, Exact Times (brackets for exact times), how long new classes last, fade classes that are over.
- **Moving & resizing**: *Resizing changes the class time*. Turn it off and dragging a class's bottom edge
  only makes its block taller (easier to read) while the time you set stays the same. Also: snap to
  5, 10, 15 or 30 minutes, and Reset All for blocks you made taller.
- **Reminders**: before each class (default 5 minutes). Clicking a reminder opens the class's first link.
- **Your classes**: where they're saved, export and import a backup.

Your classes are saved in `~/Library/Application Support/Calendhr/classes.json`. (The app used to be called Homeroom; the first time Calendhr opens it copies the old `Homeroom` folder and settings over, and leaves the old ones as a backup.)

## Website
The `docs` folder is the website (plain HTML, CSS and JavaScript, no build step), served by GitHub Pages.
It has the same week view, dragging, editor, Exact Times, zoom, settings and keyboard keys (N, T, [, ],
E, Delete, Shift+E, + and −, Ctrl/⌘Z). Without signing in, classes are kept in that browser. Export and
Import use the same backup file as the Mac app. Reminders work while the page is open.

To try it locally: `cd docs && python3 -m http.server 8765`, then open http://localhost:8765.

## Sign-in and sync
Accounts and syncing use Firebase (free tier): email-and-password sign-in, and one Firestore document
per account (`users/{id}`) holding the same JSON as `classes.json`. Changes show up on the website right
away and in the Mac app within 30 seconds (or as soon as you switch to it).
Settings sync too: appearance, theme, accent color, week start, hour height, Exact Times, new class length, fading past
classes, resizing, snap and hidden classes. Reminders, the menu bar icon and the sidebar stay per device.

To set it up: create a Firebase project, turn on *Authentication → Email/Password* and *Firestore*,
publish the rules in `firestore.rules`, and add a web app. Put its `apiKey`, `authDomain`, `projectId` and
`appId` in `docs/config.js`, and the same `apiKey` and `projectId` in `CloudConfig` in `app/Calendhr.swift`.
These keys are public by design; the rules are what keep each account's classes private.

### Dashboard
`dashboard.html` on the website shows how many people use Calendhr: accounts, people active today and
in the last 7 and 30 days, new accounts, a chart of active people per day, web vs Mac, and themes.
Once a day each signed-in copy saves a small note at `activity/{id}`: dates, a class count and the theme.
It has no names, emails or class details. The rules let only the owner's account (its id is in
`firestore.rules`) read everyone's notes. People who use Calendhr without signing in aren't counted.
Your account gets an Open Dashboard button in Settings → Account, on the website and the Mac app.
Add `?demo` to the address to see the page with made-up numbers.

### Report an Issue
Settings → Help → Report an Issue (website and Mac app) sends a short note to `reports/` in Firestore:
the type (problem, idea or other), the message, and, if ticked, app details (browser or macOS version,
theme, class count; no class names or links). The sender's email goes along only when they tick
"Let the developer reply". Anyone can send one; only the owner's account can read them, mark them done
or delete them. They show up under Reports on the dashboard.

## Build
- `Build Calendhr.command` builds, installs in Applications and reopens the app. Needs Apple's command
  line tools (`xcode-select --install`).
- `Make Installer.command` packs the app into `Calendhr.dmg` to share.
- `CALENDHR_NO_INSTALL=1 bash build.sh` builds without installing.
