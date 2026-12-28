#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'ljiulong/takt-releases';
const API_BASE = 'https://api.github.com';
const STABLE_TAG_RE = /^v(\d+\.\d+\.\d+)$/;
const SHA256_LINE_RE = /^([a-fA-F0-9]{64})\s+\*?(.+)$/;

const ROOT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const CASK_PATH = join(ROOT_DIR, 'Casks', 'takt.rb');

function parseArgs(argv) {
  let tag = '';
  let check = false;
  let dryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check') {
      check = true;
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--tag') {
      const next = argv[i + 1];
      if (!next) {
        throw new Error('--tag requires a value (e.g. v0.2.103)');
      }
      tag = next.trim();
      i += 1;
    } else if (arg === '-h' || arg === '--help') {
      console.log('Usage: node scripts/sync-cask.mjs [--tag <vX.Y.Z>] [--check] [--dry-run]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { tag, check, dryRun };
}

function githubHeaders(accept = 'application/vnd.github+json') {
  const headers = {
    Accept: accept,
    'User-Agent': 'takt-homebrew-sync',
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchRelease(tag) {
  const path = tag
    ? `/repos/${REPO}/releases/tags/${encodeURIComponent(tag)}`
    : `/repos/${REPO}/releases/latest`;
  const response = await fetch(`${API_BASE}${path}`, { headers: githubHeaders() });
  if (!response.ok) {
    throw new Error(`Failed to fetch release from ${path}: HTTP ${response.status}`);
  }
  return response.json();
}

async function fetchChecksums(release) {
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const checksumAsset = assets.find((asset) => asset?.name === 'SHA256SUMS.txt');
  if (!checksumAsset?.browser_download_url) {
    throw new Error(`Release ${release.tag_name} is missing SHA256SUMS.txt`);
  }

  const response = await fetch(checksumAsset.browser_download_url, {
    headers: { 'User-Agent': 'takt-homebrew-sync' },
  });
  if (!response.ok) {
    throw new Error(`Failed to download SHA256SUMS.txt: HTTP ${response.status}`);
  }
  const text = await response.text();
  const map = new Map();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(SHA256_LINE_RE);
    if (!match) continue;
    map.set(match[2].trim(), match[1].toLowerCase());
  }
  return map;
}

function renderCask({ version, armSha256, x64Sha256 }) {
  const hasIntel = Boolean(x64Sha256);
  const headerLines = hasIntel
    ? [
        'cask "takt" do',
        '  arch arm: "arm64", intel: "x64"',
        '',
        `  version "${version}"`,
        `  sha256 arm:   "${armSha256}",`,
        `         intel: "${x64Sha256}"`,
        '',
        `  url "https://github.com/${REPO}/releases/download/v#{version}/Takt-#{version}-mac-#{arch}.dmg",`,
        `      verified: "github.com/${REPO}/"`,
      ]
    : [
        'cask "takt" do',
        `  version "${version}"`,
        `  sha256 "${armSha256}"`,
        '',
        `  url "https://github.com/${REPO}/releases/download/v#{version}/Takt-#{version}-mac-arm64.dmg",`,
        `      verified: "github.com/${REPO}/"`,
      ];

  const dependsLines = hasIntel
    ? ['  depends_on macos: ">= :monterey"']
    : ['  depends_on arch: :arm64', '  depends_on macos: ">= :monterey"'];

  return [
    ...headerLines,
    '  name "Takt"',
    '  name "醒木 · Takt"',
    '  desc "Local-first infinite-canvas AI video, short drama, and motion comic studio"',
    '  homepage "https://takttv.com/"',
    '',
    '  livecheck do',
    `    url "https://github.com/${REPO}"`,
    '    strategy :github_latest',
    '  end',
    '',
    '  auto_updates true',
    ...dependsLines,
    '',
    '  app "Takt.app"',
    '',
    '  zap trash: [',
    '    "~/Library/Application Support/Takt",',
    '    "~/Library/Caches/@taktdesktop-updater",',
    '    "~/Library/Caches/com.takt.studio",',
    '    "~/Library/Caches/com.takt.studio.ShipIt",',
    '    "~/Library/Logs/Takt",',
    '    "~/Library/Preferences/com.takt.studio.plist",',
    '    "~/Library/Saved Application State/com.takt.studio.savedState",',
    '  ]',
    '',
    '  caveats <<~EOS',
    '    醒木 · Takt macOS builds are currently unsigned.',
    '    On first launch, if macOS Gatekeeper blocks the app or reports it as damaged:',
    '      1. Open System Settings -> Privacy & Security and click "Open Anyway", or',
    '      2. Run: xattr -cr /Applications/Takt.app',
    '',
    '    Your projects and workspace data (~/TaktProjects and ~/.takt) are preserved on uninstall and zap.',
    '  EOS',
    'end',
    '',
  ].join('\n');
}

async function main() {
  const { tag, check, dryRun } = parseArgs(process.argv.slice(2));
  if (tag && !STABLE_TAG_RE.test(tag)) {
    throw new Error(`Invalid stable release tag: ${tag} (expected vX.Y.Z)`);
  }

  const release = await fetchRelease(tag);
  if (release.draft || release.prerelease) {
    throw new Error(`Refusing to sync non-stable release: ${release.tag_name}`);
  }
  const tagMatch = String(release.tag_name ?? '').match(STABLE_TAG_RE);
  if (!tagMatch) {
    throw new Error(`Release tag is not a stable SemVer tag: ${release.tag_name}`);
  }
  const version = tagMatch[1];

  const assets = Array.isArray(release.assets) ? release.assets : [];
  const assetNames = new Set(assets.map((asset) => asset?.name).filter(Boolean));
  const armDmgName = `Takt-${version}-mac-arm64.dmg`;
  const x64DmgName = `Takt-${version}-mac-x64.dmg`;

  if (!assetNames.has(armDmgName)) {
    throw new Error(`Release ${release.tag_name} is missing ${armDmgName}`);
  }

  const checksums = await fetchChecksums(release);
  const armSha256 = checksums.get(armDmgName);
  if (!armSha256) {
    throw new Error(`SHA256SUMS.txt is missing checksum for ${armDmgName}`);
  }

  const x64Sha256 = assetNames.has(x64DmgName) ? checksums.get(x64DmgName) ?? '' : '';
  if (assetNames.has(x64DmgName) && !x64Sha256) {
    throw new Error(`SHA256SUMS.txt is missing checksum for ${x64DmgName}`);
  }

  const nextContent = renderCask({ version, armSha256, x64Sha256 });

  if (dryRun) {
    process.stdout.write(nextContent);
    return;
  }

  let currentContent = '';
  try {
    currentContent = readFileSync(CASK_PATH, 'utf8');
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }

  if (check) {
    if (currentContent !== nextContent) {
      console.error(`Casks/takt.rb is out of date with ${release.tag_name}`);
      process.exit(1);
    }
    console.log(`Casks/takt.rb matches ${release.tag_name}`);
    return;
  }

  if (currentContent === nextContent) {
    console.log(`Casks/takt.rb is already up to date at ${release.tag_name}`);
    return;
  }

  mkdirSync(dirname(CASK_PATH), { recursive: true });
  writeFileSync(CASK_PATH, nextContent, 'utf8');
  console.log(`Updated Casks/takt.rb to ${release.tag_name}${x64Sha256 ? ' (arm64 + x64)' : ' (arm64)'}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
