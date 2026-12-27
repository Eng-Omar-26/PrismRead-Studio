# PrismRead Studio

PrismRead Studio is a bilingual document workspace for Windows and Android, developed by Omar Kassim.

## Latest update 1.4.1

Download the four current packages from the [v1.4.1 release](https://github.com/Eng-Omar-26/PrismRead-Studio/releases/tag/v1.4.1). Windows offers Setup and portable x64/x86. Android requires Android 8 or later.

- Edit DOCX documents with fonts, sizes, formatting, lists, tables and images. Save an editable DOCX.
- Export displayed Word pages to an image-based PDF in order. Convert PDF to editable Word text or page images.
- View PowerPoint slides individually or continuously, zoom with touch, present fullscreen and navigate with keyboard arrows.
- Adjust the PDF pen width. Interactive PDF books, quizzes, HTML export, annotations, OCR and document tools remain available.
- Android Word editing places the actions above the zoom and page controls. Pinch with two fingers to zoom without reopening the document.

Complex Office formatting and pagination may differ from Microsoft Office. Image-based PDFs have nonselectable text. Windows requires Microsoft Edge WebView2 Runtime.

## Build from source

The current build lives in `source/`. The older `work/` and `outputs/` trees at the repository root are retained as historical project files.

On Windows install Node.js and .NET Framework 4.x. Run from the repository root.

```powershell
.\build.ps1
```

The web bundle and Windows x64/x86 portable ZIPs and Setup are generated in `source/outputs/`.

To build Android too, install JDK 21 and Android SDK platform 35 and build-tools 35.0.0. Arrange the tools directory with `jdk/`, `sdk/` and `libs/`. Fetch and verify the Java dependencies using the included script.

```powershell
.\source\work\PrismRead-Android\fetch-libs.ps1 -Tools C:\path\to\android-tools
# Set PRISM_SIGN_PASSWORD securely in the environment.
.\build.ps1 -AndroidTools C:\path\to\android-tools -AndroidKeyStore C:\path\to\release.p12
```

The Android keystore alias is `prismread`. Use the same signing key for updates. Signing keys and passwords are excluded from the repository.

The UI smoke test is `node source/test-ui.cjs` after building. It requires Chrome at the path specified in the test. It exercises desktop and mobile viewport editing, conversion, pen width, slide navigation and touch zoom.

## Project structure

- `source/work/` contains the current interface, Windows application and installer, Android native project and runtime dependencies.
- `source/build-web.cjs` builds the web interface from the base documents and scripts.
- `source/vendor/` contains the bundled presentation and Word rendering libraries.
- `source/work/PrismRead-Android/` contains Android sources and build scripts.

Developed by Omar Kassim · [LinkedIn](https://www.linkedin.com/in/omar-kassim-7b6672442/) · [Website](https://bashdeveloper.amplify.app/)

Third-party components retain their respective licenses. Notices are included with the builds and source. No license for the original PrismRead Studio code is granted by this repository.
