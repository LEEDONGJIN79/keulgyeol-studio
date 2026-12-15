<p align="center"><a href="https://leedongjin79.github.io/keulgyeol-studio/?lang=en"><img src="docs/img/banner.en.png" alt="Keulgyeol Studio v2. Read the writing as it happens" width="100%"></a></p>

<p align="center">
  <a href="https://leedongjin79.github.io/keulgyeol-studio/?lang=en"><b>See the website</b></a> &nbsp;|&nbsp;
  <a href="#download"><b>Download for free</b></a> &nbsp;|&nbsp;
  <a href="README.md">한국어</a>
</p>

A finished essay shows only the result. You cannot see how often the first sentence was deleted, where the student stopped to think, or which paragraph suddenly arrived in one piece.

**Keulgyeol Studio keeps that time.** It records how much a student writes each minute, and lets the teacher play the writing back like a video. An AI then drafts feedback by the teacher's own criteria, and the teacher reads it, edits it and returns it.

![Minute-by-minute bars grow as a student writes; the teacher replays the process and picks the AI they subscribe to, names are masked, the teacher edits the AI draft, and the text before and after revision is shown side by side](docs/demo.en.gif)

## If this sounds familiar

- You stopped halfway through an essay and wondered, **“Did this student really write it?”**
- You want to write a comment for all thirty students, but **there is not enough time**
- You would like help from an AI, but worry about **student names and writing leaving the classroom**
- You gave feedback and never found out **what the student changed**

A Korean language teacher built this to solve these four problems.

## What it does

### 1. See the whole class writing at a glance

Each student has a small graph, and one bar is one minute of writing. Text pasted from outside leaves a red bar, and leaving the window leaves a dashed box. Texts to check first are marked “Needs review” or “Suspected copy-paste”.

![Dashboard table with eight students, their status, writing graphs, paste and window-exit counts, and scores](docs/img/screens/01-class-overview.png)

### 2. Play the writing process back

Deleted sentences, rewritten passages and pauses replay at 2×, 8× or 30×. The graph is not a verdict. It is a reason to ask: “What were you thinking about here?”

![Replay of the writing process, paused, with the pasted sentence marked in red](docs/img/screens/02-replay.png)

### 3. Students just open a link

They install nothing and need no Google account. They follow a link or QR code, enter their number and name, and write. With the full-screen lock on, the text locks the moment they leave the window.

![Student writing page with the question, the text, character count and writing time](docs/img/screens/03-student.png)

### 4. Feedback follows the method you choose

Combine any of the ten methods below, at one of three depths. Upload your own rubric as an Excel, Hangul or Word file and the feedback follows it.

| | |
|---|---|
| **Strengths and next steps** | **Logic and evidence check** |
| **Feedback by scoring criterion** | **Structure check** |
| **What to do next** | **Sentences and spelling** |
| **Comments by sentence** | **Reader's response** |
| **Questions that open up thinking** | **Essay scoring** |

The AI does not rewrite the text for the student. It is told to explain what to improve and why, and not to judge who wrote the text or guess at the student's character. Every instruction sent to the AI is public in [prompting.py](도우미/app/prompting.py) (in Korean).

| Methods and depth | Scoring elements and points |
|:---:|:---:|
| ![Choosing among ten feedback methods and three depths](docs/img/screens/04-feedback-options.png) | ![Setting points and level descriptions for each scoring element](docs/img/screens/05-rubric.png) |

### 5. Edit the draft, then return it

What the AI writes is a draft. You change, delete and add anything, scores included. Students see nothing until you return it.

![Teacher editing the scores and comments in an AI draft](docs/img/screens/06-edit-draft.png)

> **AI feedback and scores are for reference only. Teachers must read each student's writing themselves and check the result before using it.**

### 6. Compare before and after

Removed words are red and new words are green. Students can see how their own writing improved in the same way.

![First draft and revision side by side, with removed and new words in colour](docs/img/screens/07-compare.png)

## Student names do not go to the AI

Writing is stored only in the teacher's own Google Drive. There is no server run by the author, so the author cannot see it either. Names and numbers on the class list are replaced with marks before sending, and if even one remains, nothing is sent. You see the exact text first.

![Checking the text before sending, with the name and school replaced by placeholders](docs/img/screens/08-name-masking.png)

## Use the AI you already subscribe to

Sign in with your own Claude, ChatGPT or Gemini (Google Antigravity) account. Keulgyeol charges nothing. Without an AI subscription, assignments, writing records, replay and feedback you write yourself all still work.

![Choosing between Claude, GPT and Antigravity](docs/img/screens/09-choose-ai.png)

## Download

| Mac | Windows | Linux |
|:---:|:---:|:---:|
| [**Get for Mac**](https://github.com/LEEDONGJIN79/keulgyeol-studio/releases/latest/download/KeulgyeolStudio-v2-mac.pkg) | [**Get for Windows**](https://github.com/LEEDONGJIN79/keulgyeol-studio/releases/latest/download/KeulgyeolStudio-v2-windows-setup.exe) | [**Get for Linux**](https://github.com/LEEDONGJIN79/keulgyeol-studio/releases/latest/download/KeulgyeolStudio-v2-linux.tar.gz) |
| macOS 12 or later | Windows 10, 11 (preview) | Python 3.8 or later (preview) |

1. **Install.** Mac: open the `.pkg`. Windows: open the `.exe`; an icon appears on the desktop. Linux: extract it and run `bash install.sh`.
2. **Follow the first-setup page.** You make a copy in your own Google Drive and deploy it, once. Choose your language at the top right.
3. **Open the dashboard.** From then on, just click the icon.

You do not need IT staff or administrator rights. The screens are available in Korean, English, Japanese, German and Chinese. The pictures on this page show the Korean version.

### Before you download

- **The Windows and Linux builds have never been run on a real machine.** They were only built on a Mac. Installation or launch may fail. Reports from people who try them are very welcome.
- **The Mac installer is not notarized by Apple.** macOS therefore shows an "unidentified developer" warning.
- **The Windows installer is not signed.** Windows may show "Windows protected your PC" the first time; click [More info], then [Run anyway]. Installing and starting from the icon are tested automatically on a GitHub Windows machine.
- **The English, Japanese, German, and Chinese translations are machine-made.** They have not been fully reviewed by people and may contain awkward or wrong wording. Korean is the original.
- On Linux, reading text from photos (OCR) and PDFs is not supported.
- This is a one-person project. Replies may be slow.

## A star helps

If you think this could be useful in a classroom, press **☆ Star** at the top right. Stars make it easier for other teachers to find. Tell us how it went, or what you wish it did, in [Issues](https://github.com/LEEDONGJIN79/keulgyeol-studio/issues). One line is enough.

## FAQ

<details>
<summary><b>Is it really free?</b></summary>

Yes. Keulgyeol Studio charges nothing. The AI features need an AI subscription that the teacher has signed up for separately; that cost is paid to the AI company.

</details>

<details>
<summary><b>macOS says it cannot be opened because the developer is unidentified.</b></summary>

The installer is not notarized. Go to [System Settings] > [Privacy & Security] and click [Open Anyway] near the bottom. If you are not comfortable with that, do not install it.

</details>

<details>
<summary><b>During setup Google says "Google hasn't verified this app".</b></summary>

This appears because the copy made in your own Drive has not gone through Google's review. The developer address shown on that screen is your own account, the one that made the copy. Follow the instructions on the first-setup page.

</details>

<details>
<summary><b>I cannot choose [Anyone] for access.</b></summary>

Your school's Google account blocks it. Try a personal Google account.

</details>

<details>
<summary><b>Do students need to install anything?</b></summary>

No. Students write in the browser, using the link or QR code the teacher gives them.

</details>

<details>
<summary><b>Can I use the AI's scores as they are?</b></summary>

No. AI feedback and scoring are reference drafts only. The teacher must read, check, and correct them before use.

</details>

<details>
<summary><b>How do I uninstall?</b></summary>

Mac: move Keulgyeol Studio v2 (글결 스튜디오 v2) from Applications to the Trash. Windows: double-click [지우기] (Uninstall) in the extracted folder. Linux: run `bash ~/.local/share/keulgyeol-studio/uninstall.sh`. Student writing saved in Google Drive is not deleted.

</details>

<details>
<summary><b>How exactly is personal data handled?</b></summary>

- Student writing, rosters, and scores are stored only in **the teacher's Google Drive**. Nothing is collected on anyone else's server, including the author's.
- The small helper program installed on the computer listens **only on this computer (127.0.0.1)**. It cannot be reached from outside.
- Before text is sent to an AI, student names and numbers are replaced with placeholders such as `[이름1]`. The mapping between real names and placeholders exists only in this computer's memory. The teacher can add more words to hide (for example the school name).
- The masked text goes to the AI company the teacher has signed in to (Anthropic, OpenAI, or Google). How it is handled there follows that company's terms and the settings of the teacher's account.
- Automatic masking is not perfect. If a student writes identifying details inside the text itself (a nickname, a home address, family circumstances), those may remain. Please read sensitive writing yourself before sending it to an AI.
- To tell you about new versions, the program reads one small file holding a version number from GitHub. Nothing is sent.
- The copy in your Google Drive downloads a new program from GitHub only when you press [Update] on the dashboard, and keeps it inside the copy. Nothing changes unless you press it, and nothing is sent. You can go back with [Go back to the previous version].
- Fonts are loaded from outside addresses (Google Fonts, jsDelivr). No student writing is sent to them, but connection records such as IP addresses may be kept by those services.

</details>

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

[MIT License](LICENSE). Anyone may use, change and share it as long as the copyright notice is kept. Third-party work is listed in [THIRD_PARTY.md](THIRD_PARTY.md).

---

Made by Lee Dongjin, Semyeong High School. Contact [gappaywam@hanmail.net](mailto:gappaywam@hanmail.net)<br>
The students, texts and scores shown are made-up examples.
