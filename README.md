# PrismRead Studio

A Windows desktop document workspace developed by Omar Kassim. PrismRead Studio 1.3.1 brings PDF reading, annotations, page tools, document and image conversion, OCR, and HTML viewing into a bilingual Arabic and English interface.

## Features

- PDF reading, zoom, search, page navigation, merging and extraction
- Drawing, highlights, editable shapes and text annotations
- Word and Excel viewing, image conversion, and PDF conversion tools
- Image enhancement and cropping, plus English and Arabic OCR
- HTML viewing powered by Microsoft Edge WebView2
- Ten themes, three layouts, and a collapsible sidebar
- Portable x64 and x86 builds and a Windows installer

## Windows requirements

Windows 10 or 11 and the Microsoft Edge WebView2 Runtime are required. The portable edition includes the application files. The installer offers an installation directory and optional post-install actions.

## Build from source

Install Node.js and .NET Framework 4.x on Windows. The build scripts use the Windows .NET Framework C# compiler at `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`.

From the repository root, run PowerShell:

```powershell
.\build.ps1
```

The build generates both portable ZIPs and the setup executable in `dist/`. The bundled WebView2 SDK, PDF tools, OCR data, and qpdf files are used by the build. Third-party notices are included with the portable output.

## Project structure

- `work/PrismRead.cs` and `work/PrismSetup.cs` contain the Windows application and installer.
- `work/*.js` and `work/*.css` contain the interface and document tools.
- `work/studio-build.cjs` bundles the interface and resources.
- `outputs/` contains the base interface and application icon used as source assets.

## Credits

Developed by Omar Kassim  
[LinkedIn](https://www.linkedin.com/in/omar-kassim-7b6672442/) · [Website](https://bashdeveloper.amplify.app/)

Third-party components retain their respective licenses. See the license and notice files alongside the bundled components. No license for the original PrismRead Studio code is granted by this repository.
