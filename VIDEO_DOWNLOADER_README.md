# WebDock Video Downloader Setup

## Installing yt-dlp

The video downloader feature requires `yt-dlp` to be installed on your system.

### Windows Installation

1. **Using winget (Recommended)**:
   ```powershell
   winget install yt-dlp
   ```

2. **Using Chocolatey**:
   ```powershell
   choco install yt-dlp
   ```

3. **Manual Installation**:
   - Download `yt-dlp.exe` from: https://github.com/yt-dlp/yt-dlp/releases
   - Place it in a folder that's in your PATH (e.g., `C:\Windows\System32`)

### Verify Installation

Open a new terminal and run:
```powershell
yt-dlp --version
```

If you see a version number, you're all set!

## Supported Sites

yt-dlp supports downloading from 1000+ websites including:
- YouTube
- Twitter/X
- Instagram
- Facebook
- TikTok
- Vimeo
- Reddit
- And many more!

## Usage

1. Go to the **Downloads** tab in WebDock
2. Paste any video URL
3. Click **DOWNLOAD**
4. Videos will be saved to your Downloads folder

Enjoy! 🎥
