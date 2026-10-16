import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(here, '..', 'manifest.json'), 'utf8'));

function srcVersion(file, re) {
  const t = fs.readFileSync(path.join(here, '..', file), 'utf8');
  return (t.match(re) || [])[1];
}

describe('đồng bộ version', () => {
  it('manifest.json', () => {
    assert.match(manifest.version, /^3\.\d+\.\d+$/);
  });
  it('package.json khớp manifest', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(here, '..', 'package.json'), 'utf8'));
    assert.equal(pkg.version, manifest.version);
  });
  it('constants.VERSION khớp manifest', () => {
    assert.equal(srcVersion('src/shared/constants.js', /export const VERSION\s*=\s*"([^"]+)"/), manifest.version);
  });
  it('content namespace khớp manifest', () => {
    assert.equal(srcVersion('src/content/namespace.js', /version:\s*"([^"]+)"/), manifest.version);
  });
  it('README + CHANGELOG nhắc đúng version hiện tại', () => {
    const readme = fs.readFileSync(path.join(here, '..', 'README.md'), 'utf8');
    const changelog = fs.readFileSync(path.join(here, '..', 'CHANGELOG.md'), 'utf8');
    assert.ok(readme.includes(`Phiên bản: ${manifest.version}`));
    assert.ok(changelog.includes(`[${manifest.version}]`));
  });
});
