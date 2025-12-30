# ShotScreen - Cross-Platform Screen Capture Application

A powerful cross-platform application for capturing screenshots and recording screen video with seamless Google Drive integration.

## 🚀 Features

- **📸 Screenshot Capture**: Capture high-quality screenshots on Windows, macOS, and Android
- **🎥 Screen Recording**: Record your screen with pause/resume functionality
- **☁️ Google Drive Integration**: Automatically upload captures to your Google Drive
- **📱 Cross-Platform**: Works on Android mobile and Windows/macOS desktop
- **🎨 Modern UI**: Beautiful, intuitive interface with dark mode support

## 📋 Prerequisites

- **Node.js** 18 or higher
- **npm** or **yarn**
- **Android Studio** (for Android development)
- **Java JDK** 11 or higher (for Android)
- **Google Cloud Project** with Drive API enabled (see [SETUP_GOOGLE_DRIVE.md](SETUP_GOOGLE_DRIVE.md))

## 🛠️ Installation

### 1. Clone and Install Dependencies

```bash
# Install React Native dependencies
npm install

# Install Electron dependencies (for desktop)
cd electron
npm install
cd ..
```

### 2. Configure Google Drive API

Follow the instructions in [SETUP_GOOGLE_DRIVE.md](SETUP_GOOGLE_DRIVE.md) to:
1. Create a Google Cloud Project
2. Enable Google Drive API
3. Create OAuth 2.0 credentials
4. Update `src/config/google-drive.config.ts` with your credentials

### 3. Android Setup

```bash
# Link native modules
npx react-native link

# For Android, ensure you have:
# - Android SDK installed
# - ANDROID_HOME environment variable set
# - An Android device or emulator running
```

## 🚀 Running the Application

### Android

```bash
# Start Metro bundler
npm start

# In another terminal, run on Android
npm run android
```

### Desktop (Electron)

```bash
# Run Electron app
npm run electron

# Or build for production
npm run electron:build:win  # Windows
npm run electron:build:mac  # macOS
```

## 📱 Usage

### Taking Screenshots

1. Open the app
2. Tap/Click "Capture Screenshot"
3. Grant permissions if prompted
4. Screenshot is saved to your device

### Recording Screen

1. Tap/Click "Start Recording"
2. Grant screen recording permission
3. Use pause/resume as needed
4. Tap/Click "Stop Recording" when done
5. Video is saved to your device

### Google Drive Upload

1. Tap/Click "Sign In to Google Drive"
2. Complete OAuth authentication
3. Select any capture and tap "Upload"
4. File is uploaded to "ShotScreen Captures" folder in your Drive

## 📁 Project Structure

```
ShotScreen/
├── src/
│   ├── components/        # Reusable UI components
│   ├── screens/          # Screen components
│   ├── services/         # Business logic services
│   ├── config/           # Configuration files
│   ├── types/            # TypeScript type definitions
│   └── utils/            # Utility functions
├── android/              # Android native code
│   └── app/src/main/java/com/shotscreen/
│       ├── ScreenCaptureModule.java
│       └── ScreenCapturePackage.java
├── electron/             # Electron desktop app
│   ├── main.js          # Main process
│   ├── preload.js       # Preload script
│   └── renderer/        # Renderer process
└── package.json         # Dependencies
```

## 🔧 Configuration

### Storage Location

- **Android**: `{DocumentDirectory}/ShotScreen/`
- **Windows**: `C:\Users\Public\Documents\ShotScreen\`
- **macOS**: `~/Documents/ShotScreen/`

### Video Quality

Edit recording settings in `src/services/ScreenCaptureService.ts`:
- Resolution: Matches screen resolution
- Bitrate: 5 Mbps (configurable)
- Frame rate: 30 fps (configurable)

## 🐛 Troubleshooting

### Android Permissions

If screenshots/recordings fail:
1. Go to Settings > Apps > ShotScreen
2. Enable Storage and Microphone permissions
3. Restart the app

### Google Drive Upload Fails

1. Check your internet connection
2. Verify OAuth credentials are correct
3. Ensure Google Drive API is enabled in Cloud Console
4. Check token hasn't expired (sign out and sign in again)

### Electron App Won't Start

1. Delete `electron/node_modules`
2. Run `cd electron && npm install`
3. Try running with `npm run electron` again

## 📝 Development

### Adding New Features

1. Create service in `src/services/`
2. Add UI components in `src/components/`
3. Update screens in `src/screens/`
4. Add types in `src/types/`

### Building for Production

```bash
# Android APK
cd android
./gradlew assembleRelease

# Electron Windows
npm run electron:build:win

# Electron macOS
npm run electron:build:mac
```

## 🤝 Contributing

Contributions are welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- React Native community
- Electron team
- Google Drive API documentation

## 📞 Support

For issues and questions:
- Open an issue on GitHub
- Check existing documentation
- Review troubleshooting section

---

**Made with ❤️ for productivity enthusiasts**
