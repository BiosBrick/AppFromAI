const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * Ollama in rete locale risponde in http. La chiave `android.usesCleartextTraffic`
 * di app.json viene ignorata da Expo, quindi senza questo plugin le build di
 * release bloccano ogni richiesta http.
 */
module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    app.$['android:usesCleartextTraffic'] = 'true';
    return c;
  });
