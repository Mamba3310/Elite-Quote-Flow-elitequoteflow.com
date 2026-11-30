import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const indexPath = resolve('public/index.html');
const token = '__BUILD_SHA__';
const [, , arg] = process.argv;
const checkOnly = arg === '--check';
const sha = checkOnly ? '' : arg;

if (!checkOnly && !/^[0-9a-f]{40}$/i.test(sha || '')) {
  console.error('Usage: node scripts/version-assets.js <40-character-git-sha> | --check');
  process.exit(2);
}

const html = await readFile(indexPath, 'utf8');
const count = html.split(token).length - 1;
const assetReferences = [...html.matchAll(/(?:href|src)="(?!https?:\/\/)[^"]+\.(?:css|js)(?:\?v=([^"]+))?"/g)];
const unversioned = assetReferences.filter(([, version]) => version !== token && !/^[0-9a-f]{12}$/i.test(version || ''));

if (checkOnly) {
  if (unversioned.length > 0) {
    console.error(`Found ${unversioned.length} local CSS/JS asset references without a commit version.`);
    process.exit(1);
  }
  console.log(`Checked ${assetReferences.length} local CSS/JS asset URLs for commit versioning.`);
} else {
  if (count === 0) {
    console.error('No build-version placeholders found; refusing to stamp an unexpected homepage.');
    process.exit(1);
  }
  await writeFile(indexPath, html.replaceAll(token, sha.slice(0, 12)));
  console.log(`Versioned ${count} local asset references with ${sha.slice(0, 12)}.`);
}
