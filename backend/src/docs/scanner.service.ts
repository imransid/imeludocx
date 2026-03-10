import { readdir, readFile, access } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import type { ImeluDocxConfig, DocCategory } from './imeludocx.config';
import { detectCategory } from './imeludocx.config';
import { extractEndpoints, type ExtractedEndpoints } from './endpoint-extractor';

export type DocCandidate = {
  path: string;
  title: string;
  sourceFile: string;
  content: string;
  contentHash: string;
  category: DocCategory;
  /** Set for controller files: detected REST endpoints for better doc generation. */
  endpoints?: ExtractedEndpoints | null;
};

/** Files to always pick up regardless of include patterns (for release category). */
const RELEASE_FILES: string[] = [
  'package.json',
  'README.md',
  'CHANGELOG.md',
  '.env.example',
  'nest-cli.json',
  'tsconfig.json',
  'Dockerfile',
  'docker-compose.yml',
  'docker-compose.yaml',
];

async function walkDir(
  dir: string,
  baseDir: string,
  out: string[],
  extensions: string[],
): Promise<void> {
  try {
    await access(dir);
  } catch {
    return;
  }
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== 'node_modules' && e.name !== 'dist' && !e.name.startsWith('.')) {
        await walkDir(full, baseDir, out, extensions);
      }
    } else if (e.isFile() && extensions.some((ext) => e.name.endsWith(ext))) {
      out.push(relative(baseDir, full));
    }
  }
}

function matchesPattern(relPath: string, includePatterns: string[]): boolean {
  const SEGMENTS = '<<<SEG>>>'; // placeholder so the * in (?:[^/]+/)* is not replaced
  return includePatterns.some((p) => {
    const suffix = p.replace(/^\*\*\/?/, '').replace(/\*/g, '');
    if (relPath.endsWith(suffix)) return true;
    // IMPORTANT: escape dots FIRST, before replacing glob patterns,
    // so we don't corrupt regex character classes like [^/]*
    const regexStr =
      '^' +
      p.replace(/\./g, '\\.') // escape dots FIRST
        .replace(/\*\*\//g, SEGMENTS)
        .replace(/\*/g, '[^/]*')
        .replace(/<<<SEG>>>/g, '(?:[^/]+/)*') +
      '$';
    const re = new RegExp(regexStr);
    return re.test(relPath);
  });
}

function pathToDocPath(relPath: string, pathPrefix: string): string {
  const withoutExt = relPath.replace(/\.[^.]+$/, '');
  const noIndex = withoutExt.replace(/\/index$/, '');
  return `${pathPrefix}/${noIndex}`.replace(/\/+/g, '/');
}

function pathToTitle(relPath: string): string {
  const name = relPath.replace(/\.[^.]+$/, '').split('/').pop() ?? relPath;
  return name
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (s) => s.toUpperCase())
    .replace(/[-_.]/g, ' ')
    .trim();
}

function hash(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex').slice(0, 16);
}

export async function scanProject(projectRoot: string, config: ImeluDocxConfig): Promise<DocCandidate[]> {
  const srcDir = join(projectRoot, config.srcDir);
  const allFiles: string[] = [];
  await walkDir(srcDir, srcDir, allFiles, config.extensions ?? ['.ts', '.js']);

  // Also pick up root-level release files
  for (const releaseFile of RELEASE_FILES) {
    const fullPath = join(srcDir, releaseFile);
    try {
      await access(fullPath);
      if (!allFiles.includes(releaseFile)) {
        allFiles.push(releaseFile);
      }
    } catch {
      // file doesn't exist — skip
    }
  }

  // Also pick up prisma schema files
  const prismaDir = join(srcDir, 'prisma');
  try {
    await access(prismaDir);
    const prismaEntries = await readdir(prismaDir, { withFileTypes: true });
    for (const e of prismaEntries) {
      if (e.isFile() && (e.name.endsWith('.prisma') || e.name.endsWith('.ts'))) {
        const rel = `prisma/${e.name}`;
        if (!allFiles.includes(rel)) allFiles.push(rel);
      }
    }
  } catch {
    // no prisma dir
  }

  const candidates: DocCandidate[] = [];
  const excludePatterns = config.excludePatterns ?? [];

  for (const rel of allFiles) {
    const category = detectCategory(rel);

    // For release files, skip the pattern check — they're always included
    if (category !== 'release') {
      if (!matchesPattern(rel, config.includePatterns)) continue;
    }

    if (excludePatterns.some((p) => rel.endsWith(p.replace(/^\*\*\//, '')))) continue;

    const fullPath = join(srcDir, rel);
    let content: string;
    try {
      content = await readFile(fullPath, 'utf8');
    } catch {
      continue;
    }
    const contentHash = hash(content);
    const docPath = pathToDocPath(rel, config.pathPrefix);
    const title = pathToTitle(rel);
    const isController = /\.controller\.(ts|js)$/i.test(rel) || rel.includes('controller');
    const endpoints = isController ? extractEndpoints(content) : null;
    candidates.push({
      path: docPath,
      title,
      sourceFile: rel,
      content,
      contentHash,
      category,
      endpoints: endpoints ?? undefined,
    });
  }
  return candidates;
}
