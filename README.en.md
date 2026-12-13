# Keulgyeol Studio v2

[한국어](README.md)

**A classroom writing tool that lets the teacher read the writing process, not only the result.**
For essay and short-answer lessons: it records how each student writes, and drafts feedback and scores with AI according to the criteria the teacher sets.

Made by Lee Dongjin, Semyeong High School (세명고 이동진 제작)

![Minute-by-minute bars grow as a student writes; the teacher replays the process and picks the AI they subscribe to, names are masked, the teacher edits the AI draft, and the text before and after revision is shown side by side](docs/demo.en.gif)

All students and texts shown are fictional. The screens are shown in Korean.

> **AI feedback and scoring are for reference only. The teacher must read and check each student's writing before using them.**

---

## Three promises

1. **The writing process is visible.**
   The amount written each minute builds up as bars. Text pasted from outside and moments when the student leaves the window are recorded, and the whole writing session can be replayed from the start.
2. **Student information never goes to the AI.**
   Student writing is stored only in the teacher's own Google Drive. Names and student numbers are masked before any text is sent to an AI.
3. **Free, and installed by the teacher alone.**
   There is no charge. It installs for the teacher's own account, with no IT staff and no administrator rights.

## Download

Website: https://leedongjin79.github.io/keulgyeol-studio/?lang=en

**[Get the latest installer (Releases)](https://github.com/LEEDONGJIN79/keulgyeol-studio/releases/latest)**

| Your computer | File |
|---|---|
| Mac (macOS 12 or later) | `KeulgyeolStudio-v2-mac.pkg` |
| Windows | `KeulgyeolStudio-v2-windows.zip` |
| Linux | `KeulgyeolStudio-v2-linux.tar.gz` |

Please read [Status](#현재-상태--status) below before downloading.

## Install in three steps

1. **Run the installer.**
   - Mac: open the `.pkg` file. If macOS warns about an "unidentified developer", see the [FAQ](#faq).
   - Windows: extract the zip first, then double-click [설치하기] (Install) in the extracted folder. If "Windows protected your PC" appears, click [More info] > [Run anyway].
   - Linux: extract the archive and run `bash install.sh` in the extracted folder. (Python 3.8 or later is required.)
2. **Follow the first-setup page that opens in your browser.** You do this once. Choose your language at the top right.
   Make a copy in your Google Drive → deploy from the copy → paste the address.
3. **Open the dashboard.** From then on, just click the Keulgyeol Studio v2 icon.

AI feedback and scoring need the teacher's own AI subscription (one of Claude, ChatGPT, or Google Antigravity). Without AI, writing assignments, process recording, and Drive organisation still work.

## 현재 상태 / Status

Stated plainly:

- **The Windows and Linux builds have never been run on a real machine.** They were only built on a Mac. Installation or launch may fail. Reports from people who try them are very welcome.
- **The Mac installer is not notarized by Apple.** macOS therefore shows an "unidentified developer" warning.
- **The English, Japanese, German, and Chinese translations are machine-made.** They have not been fully reviewed by people and may contain awkward or wrong wording. Korean is the original.
- On Linux, reading text from photos (OCR) and PDFs is not supported.
- This is a one-person project. Replies may be slow.

## Privacy

- Student writing, rosters, and scores are stored only in **the teacher's Google Drive**. Nothing is collected on anyone else's server, including the author's.
- The small helper program installed on the computer listens **only on this computer (127.0.0.1)**. It cannot be reached from outside.
- Before text is sent to an AI, student names and numbers are replaced with placeholders such as `[이름1]`. The mapping between real names and placeholders exists only in this computer's memory. The teacher can add more words to hide (for example the school name).
- The masked text goes to the AI company the teacher has signed in to (Anthropic, OpenAI, or Google). How it is handled there follows that company's terms and the settings of the teacher's account.
- Automatic masking is not perfect. If a student writes identifying details inside the text itself (a nickname, a home address, family circumstances), those may remain. Please read sensitive writing yourself before sending it to an AI.
- Fonts and the QR-code library are loaded from outside addresses (Google Fonts, jsDelivr). No student writing is sent to them, but connection records such as IP addresses may be kept by those services.

## FAQ

**Is it really free?**
Yes. Keulgyeol Studio charges nothing. The AI features need an AI subscription that the teacher has signed up for separately; that cost is paid to the AI company.

**macOS says it cannot be opened because the developer is unidentified.**
The installer is not notarized. Go to [System Settings] > [Privacy & Security] and click [Open Anyway] near the bottom. If you are not comfortable with that, do not install it.

**During setup Google says "Google hasn't verified this app".**
This appears because the copy made in your own Drive has not gone through Google's review. The developer address shown on that screen is your own account, the one that made the copy. Follow the instructions on the first-setup page.

**I cannot choose [Anyone] for access.**
Your school's Google account blocks it. Try a personal Google account.

**Do students need to install anything?**
No. Students write in the browser, using the link or QR code the teacher gives them.

**Can I use the AI's scores as they are?**
No. AI feedback and scoring are reference drafts only. The teacher must read, check, and correct them before use.

**How do I uninstall?**
Mac: move Keulgyeol Studio v2 (글결 스튜디오 v2) from Applications to the Trash. Windows: double-click [지우기] (Uninstall) in the extracted folder. Linux: run `bash ~/.local/share/keulgyeol-studio/uninstall.sh`. Student writing saved in Google Drive is not deleted.

## Reporting problems

Please open an [Issue](https://github.com/LEEDONGJIN79/keulgyeol-studio/issues). Say which computer you use (Mac, Windows, Linux), what you clicked, and what appeared.

**Do not post screens or files that show student names, student writing, or rosters.** Cover them in screenshots. Do not post your Google deployment address (`https://script.google.com/macros/s/.../exec`) or your password either.

## For people who want to change the code

Folder names are in Korean because the build scripts and tests refer to them by name.

| Folder | Contents |
|---|---|
| `앱스크립트/` | Google Apps Script web app (student page, teacher dashboard, storage) |
| `도우미/app/` | Helper that runs on the teacher's computer (Python standard library only) |
| `언어/` | Translation files and the scripts that collect and insert them |
| `설치파일 만들기/` | Scripts that build the Mac, Windows, and Linux installers |
| `시험/` | Automated tests (made-up students only) |

```
node 시험/test_gas.js
python3 -B 시험/test_helper.py
```

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Terms of use

[MIT License](LICENSE). Anyone may use, change and share it as long as the copyright notice is kept.

---

Keulgyeol Studio v2 · 세명고 이동진 제작
