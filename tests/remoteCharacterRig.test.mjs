import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRigManifest } from '../src/characters/parseRig.ts';
import { parseRemoteCharacterPack } from '../src/packages/githubPackageRepo.ts';
import { parseGitHubRepoSpec } from '../src/accessories/githubAccessoryRepo.ts';

function sampleRig(partSrc = 'parts/face_base.png') {
  return {
    schema: 2,
    modelName: 'Remote Demo',
    version: '1.0.0',
    canvasWidth: 1024,
    canvasHeight: 1536,
    headPivot: [512, 480],
    neckPivot: [512, 560],
    eyeLCenter: [430, 440],
    eyeRCenter: [594, 440],
    mouthCenter: [512, 510],
    parts: [
      {
        id: 'face_base',
        name: 'Face',
        group: 'face',
        zIndex: 10,
        pivot: [512, 480],
        meshCols: 4,
        meshRows: 4,
        src: partSrc,
        bounds: { x: 350, y: 300, w: 320, h: 320 },
      },
    ],
  };
}

test('parseRigManifest resolves remote relative part paths to GitHub CDN base URL', () => {
  const base = 'https://cdn.jsdelivr.net/gh/Misakago/demo@main/characters/oc';
  const manifest = parseRigManifest(sampleRig('./model/parts/face_base.png'), 'gh:Misakago/demo:oc', {
    assetBaseUrl: base,
    maxParts: 128,
    maxCanvasDim: 4096,
  });
  assert.equal(manifest.parts[0].src, `${base}/parts/face_base.png`);
});

test('parseRigManifest blocks traversal, non-image extensions, disallowed hosts, and excessive sizes', () => {
  const base = 'https://cdn.jsdelivr.net/gh/Misakago/demo@main/characters/oc';
  assert.throws(() =>
    parseRigManifest(sampleRig('../secret.png'), 'gh:Misakago/demo:oc', { assetBaseUrl: base })
  );
  assert.throws(() =>
    parseRigManifest(sampleRig('https://evil.com/face.png'), 'gh:Misakago/demo:oc', { assetBaseUrl: base })
  );
  assert.throws(() =>
    parseRigManifest(sampleRig('parts/face.svg'), 'gh:Misakago/demo:oc', { assetBaseUrl: base })
  );
  assert.throws(() =>
    parseRigManifest({ ...sampleRig(), canvasWidth: 8192 }, 'gh:Misakago/demo:oc', {
      assetBaseUrl: base,
      maxCanvasDim: 4096,
    })
  );
});

test('parseRemoteCharacterPack builds namespaced remote CharacterPack with validated URLs', () => {
  const repo = parseGitHubRepoSpec('Misakago/demo@v1.0.0');
  assert.ok(repo);
  const pack = parseRemoteCharacterPack(
    {
      schema: 1,
      id: 'octo-oc',
      accent: '#2E7EF7',
      assetBase: '.',
      rig: 'rig.json',
      avatar: { candidates: ['parts/face_base.png'], badgeStyle: 'icon' },
      render: { bangsShadow: { alpha: 0.2, offsetY: 10 } },
      license: 'CC-BY-NC-ND-4.0',
      i18n: {
        'zh-CN': { name: '远程角色', studioTitle: '远程', tagline: '测试', featureHint: '', keywords: 'test' },
        en: { name: 'Remote OC', studioTitle: 'Remote', tagline: 'Test', featureHint: '', keywords: 'test' },
      },
    },
    {
      repo,
      packPath: 'characters/octo-oc/pack.json',
      manifestBaseUrl: 'https://cdn.jsdelivr.net/gh/Misakago/demo@v1.0.0',
      assetBaseUrl: 'https://cdn.jsdelivr.net/gh/Misakago/demo@v1.0.0',
      fallbackAssetBaseUrl: 'https://raw.githubusercontent.com/Misakago/demo/v1.0.0',
    }
  );

  assert.equal(pack.id, 'gh:Misakago/demo@v1.0.0:octo-oc');
  assert.equal(
    pack.rigUrl,
    'https://cdn.jsdelivr.net/gh/Misakago/demo@v1.0.0/characters/octo-oc/rig.json'
  );
  assert.equal(
    pack.avatar.candidates[0],
    'https://cdn.jsdelivr.net/gh/Misakago/demo@v1.0.0/characters/octo-oc/parts/face_base.png'
  );
  assert.equal(pack.remoteSource?.repoSpec, 'Misakago/demo@v1.0.0');
});
