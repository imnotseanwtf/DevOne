// electron-builder config. The app version comes from the root package.json, so
// bumping DevOne's version is all it takes to version the desktop app too.
const { version } = require('../package.json');

module.exports = {
  appId: 'dev.devone.desktop',
  productName: 'DevOne',
  artifactName: 'DevOne-${version}-${os}-${arch}.${ext}',
  extraMetadata: { version },
  directories: { output: 'dist' },
  // DevOne's logo (src/app/icon.svg) at 1024px; electron-builder makes the .icns,
  // .ico and Linux sizes from it.
  icon: 'icon.png',
  files: [
    'main.js',
    'database.js',
    'paseo.js',
    'theme-plugin/**',
    'server-url.js',
    'updater.js',
    'linux-install.js',
    'editors.js',
    'sign-in.js',
    'settings-preload.js',
    'remote-preload.js',
    'splash-preload.js',
    'ui/**',
    'icon.png',
    'package.json'
  ],
  // Not packed into app.asar: embedded-postgres runs its Postgres binaries from
  // node_modules, and binaries inside an asar archive can't be executed.
  asar: false,
  // Copies the Next.js standalone server (built by prepare-server.mjs) into the
  // app's resources. extraResources can't do it: electron-builder strips node_modules.
  afterPack: './after-pack.cjs',
  // In-app updates (updater.js) read latest*.yml from the GitHub Release. The build itself never
  // publishes; .github/workflows/desktop.yml uploads the installers and those files.
  publish: { provider: 'github', owner: 'imnotseanwtf', repo: 'devone' },
  // The zip is what the Mac updater installs; the dmg is for first installs.
  mac: { category: 'public.app-category.developer-tools', target: ['dmg', 'zip'] },
  win: { target: 'nsis' },
  linux: {
    // Same logo at the standard sizes, so desktops don't have to scale the 1024px one.
    icon: 'icons',
    target: ['deb', 'rpm'],
    category: 'Development',
    maintainer: 'Sean Gulliver Doctora',
    synopsis: 'Self-hosted developer workspace'
  }
};
