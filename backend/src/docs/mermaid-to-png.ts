/**
 * Renders Mermaid diagrams to SVG using @mermaid-js/mermaid-cli.
 * SVG is vector-based and stays readable at any zoom level.
 */

import { writeFile, unlink, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const MMDC_FLAGS = ['-t', 'dark', '-b', '#1e1e1e', '-w', '1600', '-H', '1200'];

function getBackendRoot(): string {
  return typeof __dirname !== 'undefined' ? join(__dirname, '..', '..') : process.cwd();
}

async function ensurePuppeteerBrowser(): Promise<void> {
  const root = getBackendRoot();
  const puppeteerCli = join(root, 'node_modules', 'puppeteer', 'lib', 'cjs', 'puppeteer', 'node', 'cli.js');
  try {
    await execFileAsync('node', [puppeteerCli, 'browsers', 'install', 'chrome-headless-shell'], {
      cwd: root,
      env: process.env,
      timeout: 120_000,
    });
  } catch {
    // ignore
  }
}

function isChromeMissingError(s: string): boolean {
  return /Could not find Chrome/i.test(s) || /did not perform an installation/i.test(s) || /chrome-headless-shell/i.test(s);
}

/**
 * Render Mermaid to SVG (vector, always readable when zoomed).
 */
export async function renderMermaidToSvg(
  mermaidContent: string,
  outputSvgPath: string,
): Promise<string> {
  const tempName = `er-${Date.now()}-${randomBytes(4).toString('hex')}.svg`;
  const tempPath = join(tmpdir(), tempName);
  await writeFile(tempPath, mermaidContent, 'utf8');
  try {
    await mkdir(dirname(outputSvgPath), { recursive: true });
    const cwd = getBackendRoot();

    const runMmdc = async (): Promise<void> => {
      await execFileAsync(
        'npx',
        ['-y', '@mermaid-js/mermaid-cli', ...MMDC_FLAGS, '-i', tempPath, '-o', outputSvgPath],
        { env: process.env, cwd, timeout: 90_000 },
      );
    };

    try {
      await runMmdc();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const stderr = err && typeof err === 'object' && 'stderr' in err ? String((err as { stderr?: string }).stderr) : '';
      if (isChromeMissingError(msg) || isChromeMissingError(stderr)) {
        await ensurePuppeteerBrowser();
        await runMmdc();
      } else {
        throw err;
      }
    }
    return outputSvgPath;
  } finally {
    try {
      await unlink(tempPath);
    } catch {
      // ignore
    }
  }
}

