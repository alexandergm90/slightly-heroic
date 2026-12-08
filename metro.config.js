// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Local shared packages (combat engine, game data) live outside this folder
// and are linked via file: dependencies, so Metro must watch them.
config.watchFolders = [path.resolve(__dirname, '../packages')];

module.exports = config;
