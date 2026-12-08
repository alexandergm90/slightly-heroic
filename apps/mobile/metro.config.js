// Learn more https://docs.expo.dev/guides/customizing-metro
// Expo (SDK 52+) detects the npm workspace and configures Metro for the
// monorepo automatically, so no watchFolders / nodeModulesPaths here.
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);
