const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// expo-sqlite's web build imports a .wasm file, so Metro must treat it as an asset
// (https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/#web-setup)
config.resolver.assetExts.push('wasm');

module.exports = config;
