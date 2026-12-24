const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const MARKER = '# NaRoda: keep expo-gl and Rush native modules from R8 shrinking';
const PROGUARD_RULES = [
  MARKER,
  '-keep class expo.modules.gl.** { *; }',
  '-keepclassmembers class expo.modules.gl.** { *; }',
  '-keep class expo.modules.screenorientation.** { *; }',
  '-keep class expo.modules.keepawake.** { *; }',
].join('\n');

/**
 * Garante que o R8/ProGuard não remova classes ou métodos chamados via JNI pelo expo-gl
 * nem os módulos nativos de orientação e tela ativa no APK Release.
 */
function ensureProguardRules(contents) {
  if (contents.includes(MARKER)) {
    return contents;
  }
  const separator = contents.length > 0 && !contents.endsWith('\n') ? '\n\n' : '\n';
  return `${contents}${separator}${PROGUARD_RULES}\n`;
}

function withAndroidProguardFix(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const proguardPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro',
      );
      const current = fs.existsSync(proguardPath)
        ? fs.readFileSync(proguardPath, 'utf8')
        : '';
      const next = ensureProguardRules(current);
      if (next !== current) {
        fs.mkdirSync(path.dirname(proguardPath), { recursive: true });
        fs.writeFileSync(proguardPath, next, 'utf8');
      }
      return modConfig;
    },
  ]);
}

module.exports = withAndroidProguardFix;
module.exports.ensureProguardRules = ensureProguardRules;
