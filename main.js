const { app, BrowserWindow, BrowserView, ipcMain, Menu, session, shell } = require('electron');
const { ElectronBlocker } = require('@cliqz/adblocker-electron');
const fetch = require('cross-fetch');

// Remove the default menu (File, Edit, etc.)
Menu.setApplicationMenu(null);
const path = require('path');
const fs = require('fs');
const { exec, spawn } = require('child_process');

// Simple file-based storage to avoid dependencies like electron-store
const DATA_FILE = 'apps.json';
let fullDataPath;

function getDataPath() {
    if (!fullDataPath) {
        fullDataPath = path.join(app.getPath('userData'), DATA_FILE);
        console.log('Data path:', fullDataPath);
    }
    return fullDataPath;
}

function getSavedApps() {
    try {
        const filePath = getDataPath();
        if (!fs.existsSync(filePath)) {
            return [];
        }
        const data = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(data);
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        console.error('Failed to read apps:', e);
        return [];
    }
}

function saveApps(apps) {
    try {
        const filePath = getDataPath();
        fs.writeFileSync(filePath, JSON.stringify(apps, null, 2));
    } catch (e) {
        console.error('Failed to save apps:', e);
    }
}

function createManagerWindow() {
    const win = new BrowserWindow({
        width: 1000,
        height: 700,
        minWidth: 800,
        minHeight: 600,
        frame: false,
        backgroundColor: '#1a1a2e',
        icon: path.join(__dirname, 'icon.ico'),
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    win.loadFile('index.html');
}

function launchApp(url, appName = 'WebDock App') {
    const win = new BrowserWindow({
        width: 1280,
        height: 800,
        backgroundColor: '#1a1a2e',
        frame: false,
        icon: path.join(__dirname, 'icon.ico'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    win.setTitle(appName);

    // Create BrowserView for the web content
    const view = new BrowserView({
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    win.setBrowserView(view);

    // Position the view below the titlebar (40px height)
    const updateViewBounds = () => {
        const { width, height } = win.getContentBounds();
        view.setBounds({ x: 0, y: 40, width: width, height: height - 40 });
    };

    updateViewBounds();
    win.on('resize', updateViewBounds);

    // Block popups in the BrowserView
    view.webContents.setWindowOpenHandler(() => {
        return { action: 'deny' };
    });

    // Set user agent for compatibility
    view.webContents.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36');

    // Notify titlebar when page loads
    view.webContents.on('did-start-loading', () => {
        win.webContents.send('page-loading', true);
    });

    view.webContents.on('did-stop-loading', () => {
        win.webContents.send('page-loading', false);
    });

    // Load the target URL in the BrowserView
    view.webContents.loadURL(url);

    // Load the titlebar overlay in the main window
    const titlebarPath = path.join(__dirname, 'titlebar-overlay.html').replace(/\\/g, '/');
    const titlebarUrl = `file://${titlebarPath}?name=${encodeURIComponent(appName)}`;
    win.loadURL(titlebarUrl);
}

app.whenReady().then(() => {
    createManagerWindow();

    // Initialize AdBlocker
    ElectronBlocker.fromPrebuiltAdsAndTracking(fetch).then((blocker) => {
        blocker.enableBlockingInSession(session.defaultSession);
        console.log('AdBlocker enabled!');
    }).catch(err => console.error('Failed to enable AdBlocker:', err));

    ipcMain.handle('launch-app', (event, url, appName) => {
        launchApp(url, appName);
    });

    ipcMain.handle('get-apps', () => {
        return getSavedApps();
    });

    ipcMain.handle('save-app', (event, appData) => {
        try {
            const apps = getSavedApps();
            apps.push(appData);
            saveApps(apps);
            return apps;
        } catch (err) {
            console.error('Error in save-app handler:', err);
            return [];
        }
    });

    ipcMain.handle('delete-app', (event, id) => {
        let apps = getSavedApps();
        apps = apps.filter(app => app.id !== id);
        saveApps(apps);
        return apps;
    });

    // Window control handlers for custom title bar
    ipcMain.on('window-minimize', (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win) win.minimize();
    });

    ipcMain.on('window-maximize', (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win) {
            if (win.isMaximized()) {
                win.unmaximize();
            } else {
                win.maximize();
            }
        }
    });

    ipcMain.on('window-close', (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win) win.close();
    });

    // Video download handler
    ipcMain.handle('download-video', async (event, videoUrl) => {
        try {
            const downloadsPath = app.getPath('downloads');
            const downloadId = Date.now().toString();

            return new Promise((resolve, reject) => {
                // Use yt-dlp to download the video with enhanced extraction
                const ytdlp = spawn('yt-dlp', [
                    '-f', 'best',
                    '-o', path.join(downloadsPath, '%(title)s.%(ext)s'),
                    '--newline',
                    '--no-check-certificate',  // Skip SSL verification for some sites
                    '--geo-bypass',            // Bypass geographic restrictions
                    '--extractor-args', 'youtube:player_client=web',  // Better extraction
                    videoUrl
                ]);

                let videoTitle = 'Unknown';
                let errorOutput = '';

                ytdlp.stdout.on('data', (data) => {
                    const output = data.toString();
                    console.log(output);

                    // Extract video title
                    if (output.includes('[download] Destination:')) {
                        const match = output.match(/Destination: (.+)/);
                        if (match) videoTitle = path.basename(match[1]);
                    }

                    // Send progress updates
                    if (output.includes('[download]') && output.includes('%')) {
                        const progressMatch = output.match(/(\d+\.?\d*)%/);
                        if (progressMatch) {
                            event.sender.send('download-progress', {
                                id: downloadId,
                                progress: parseFloat(progressMatch[1]),
                                title: videoTitle
                            });
                        }
                    }
                });

                ytdlp.stderr.on('data', (data) => {
                    errorOutput += data.toString();
                    console.error(`yt-dlp error: ${data}`);
                });

                ytdlp.on('close', (code) => {
                    if (code === 0) {
                        resolve({ success: true, id: downloadId, title: videoTitle });
                    } else {
                        // Extract meaningful error message
                        let errorMsg = 'Download failed';
                        if (errorOutput.includes('Unsupported URL')) {
                            errorMsg = 'This site is not supported by yt-dlp';
                        } else if (errorOutput.includes('Video unavailable')) {
                            errorMsg = 'Video is unavailable or private';
                        } else if (errorOutput.includes('No video formats found')) {
                            errorMsg = 'No downloadable video found on this page';
                        } else if (errorOutput) {
                            // Get last meaningful line of error
                            const lines = errorOutput.trim().split('\n').filter(l => l.trim());
                            errorMsg = lines[lines.length - 1] || errorMsg;
                        }
                        reject(new Error(errorMsg));
                    }
                });
            });
        } catch (error) {
            console.error('Download error:', error);
            return { success: false, error: error.message };
        }
    });

    // Get supported sites handler
    ipcMain.handle('get-supported-sites', async () => {
        return new Promise((resolve, reject) => {
            exec('yt-dlp --list-extractors', (error, stdout, stderr) => {
                if (error) {
                    reject(error);
                    return;
                }
                const extractors = stdout.split('\n').filter(line => line.trim());
                resolve(extractors);
            });
        });
    });

    // Open external URL handler
    ipcMain.on('open-external', (event, url) => {
        shell.openExternal(url);
    });

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createManagerWindow();
        }
    });

    // Auto-Updater Logic
    const { autoUpdater } = require('electron-updater');

    // Configure logging
    autoUpdater.logger = require('electron-log');
    autoUpdater.logger.transports.file.level = 'info';

    // Check for updates immediately
    autoUpdater.checkForUpdatesAndNotify();

    // Optional: Add event listeners for debug/feedback
    autoUpdater.on('checking-for-update', () => {
        console.log('Checking for update...');
    });
    autoUpdater.on('update-available', (info) => {
        console.log('Update available:', info);
    });
    autoUpdater.on('update-not-available', (info) => {
        console.log('Update not available.');
    });
    autoUpdater.on('error', (err) => {
        console.log('Error in auto-updater. ' + err);
    });
    autoUpdater.on('download-progress', (progressObj) => {
        let log_message = "Download speed: " + progressObj.bytesPerSecond;
        log_message = log_message + ' - Downloaded ' + progressObj.percent + '%';
        console.log(log_message);
    });
    autoUpdater.on('update-downloaded', (info) => {
        console.log('Update downloaded');
        // prompt user to restart etc, but for now just install next launch or use notify
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});