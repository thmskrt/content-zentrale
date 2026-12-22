// Builds the Mac app on any system: node build/build.mjs <arm64|x64> <folder with electron-v…-darwin-….zip> <rcodesign> <output folder>
import { packager } from '@electron/packager';
import { flipFuses, FuseVersion, FuseV1Options as F } from '@electron/fuses';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
const [arch, electronZipDir, rcodesign, out] = process.argv.slice(2), dir = path.resolve(import.meta.dirname, '..'), pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json')));
const [folder] = await packager({
  dir, out, arch, platform: 'darwin', electronZipDir, electronVersion: pkg.devDependencies.electron, overwrite: true, quiet: true, asar: true, prune: true,
  name: pkg.productName, appVersion: pkg.version, buildVersion: pkg.version, appBundleId: 'de.antagonist.zentrale', appCategoryType: 'public.app-category.productivity', icon: path.join(dir, 'build/icon.icns'),
  ignore: [/^\/(test|build|node_modules|update|docs|phone)($|\/)/, /package-lock\.json$/], extendInfo: { CFBundleDevelopmentRegion: 'de', NSHumanReadableCopyright: '' },
});
const app = path.join(folder, pkg.productName + '.app');
// the finished app cannot be turned into a general script runner, and only loads its own sealed code
await flipFuses(app, { version: FuseVersion.V1, [F.RunAsNode]: false, [F.EnableNodeOptionsEnvironmentVariable]: false, [F.EnableNodeCliInspectArguments]: false, [F.EnableEmbeddedAsarIntegrityValidation]: true, [F.OnlyLoadAppFromAsar]: true });
// menus and dialogs of the system in German and English are enough
const res = path.join(app, 'Contents/Resources'); for (const f of fs.readdirSync(res)) if (f.endsWith('.lproj') && !/^(de|en)\.lproj$/.test(f)) fs.rmSync(path.join(res, f), { recursive: true });
const fw = path.join(app, 'Contents/Frameworks/Electron Framework.framework/Versions/A/Resources'); for (const f of fs.readdirSync(fw)) if (f.endsWith('.lproj') && !/^(de|en)\.lproj$/.test(f)) fs.rmSync(path.join(fw, f), { recursive: true });
execFileSync(rcodesign, ['sign', app], { stdio: 'inherit' });
console.log(app);
