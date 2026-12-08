const { spawnSync } = require('node:child_process');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');

const androidDir = path.join(__dirname, '..', 'android');
const propertiesPath = path.join(androidDir, 'local.properties');
const properties = existsSync(propertiesPath) ? readFileSync(propertiesPath, 'utf8') : '';
const localSdk = properties.match(/^\s*sdk\.dir\s*=\s*(.+)$/m)?.[1].trim();
const sdk = [localSdk, process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT]
  .filter(Boolean)
  .map(directory => path.resolve(androidDir, directory))
  .find(directory => existsSync(path.join(directory, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb')));

const env = { ...process.env };
if (sdk) {
  env.PATH = [path.join(sdk, 'platform-tools'), env.PATH].filter(Boolean).join(path.delimiter);
}

const cli = path.join(path.dirname(require.resolve('react-native/package.json')), 'cli.js');
const result = spawnSync(process.execPath, [cli, 'run-android', '--port', '8082', ...process.argv.slice(2)], {
  env,
  stdio: 'inherit',
});
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
