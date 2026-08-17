/**
 * metro.config.js
 * ===============
 * Metro bundler configuration for Shunbo-Shobdo.
 *
 * Extends the default Expo Metro config to include:
 * - `.bin` files as assets (needed for TensorFlow.js model weight shards)
 * - Any other custom asset types the app needs
 */

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Add `.bin` extension so Metro bundles TensorFlow.js model weight files
// When model.json references weight shards like 'group1-shard1of1.bin',
// Metro needs to know to treat them as bundled assets.
config.resolver.assetExts.push('bin');

module.exports = config;
