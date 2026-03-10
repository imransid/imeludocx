"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderMermaidToSvg = renderMermaidToSvg;
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const node_os_1 = require("node:os");
const node_crypto_1 = require("node:crypto");
const node_child_process_1 = require("node:child_process");
const node_util_1 = require("node:util");
const execFileAsync = (0, node_util_1.promisify)(node_child_process_1.execFile);
const MMDC_FLAGS = ['-t', 'dark', '-b', '#1e1e1e', '-w', '1600', '-H', '1200'];
function getBackendRoot() {
    return typeof __dirname !== 'undefined' ? (0, node_path_1.join)(__dirname, '..', '..') : process.cwd();
}
async function ensurePuppeteerBrowser() {
    const root = getBackendRoot();
    const puppeteerCli = (0, node_path_1.join)(root, 'node_modules', 'puppeteer', 'lib', 'cjs', 'puppeteer', 'node', 'cli.js');
    try {
        await execFileAsync('node', [puppeteerCli, 'browsers', 'install', 'chrome-headless-shell'], {
            cwd: root,
            env: process.env,
            timeout: 120_000,
        });
    }
    catch {
    }
}
function isChromeMissingError(s) {
    return /Could not find Chrome/i.test(s) || /did not perform an installation/i.test(s) || /chrome-headless-shell/i.test(s);
}
async function renderMermaidToSvg(mermaidContent, outputSvgPath) {
    const tempName = `er-${Date.now()}-${(0, node_crypto_1.randomBytes)(4).toString('hex')}.svg`;
    const tempPath = (0, node_path_1.join)((0, node_os_1.tmpdir)(), tempName);
    await (0, promises_1.writeFile)(tempPath, mermaidContent, 'utf8');
    try {
        await (0, promises_1.mkdir)((0, node_path_1.dirname)(outputSvgPath), { recursive: true });
        const cwd = getBackendRoot();
        const runMmdc = async () => {
            await execFileAsync('npx', ['-y', '@mermaid-js/mermaid-cli', ...MMDC_FLAGS, '-i', tempPath, '-o', outputSvgPath], { env: process.env, cwd, timeout: 90_000 });
        };
        try {
            await runMmdc();
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            const stderr = err && typeof err === 'object' && 'stderr' in err ? String(err.stderr) : '';
            if (isChromeMissingError(msg) || isChromeMissingError(stderr)) {
                await ensurePuppeteerBrowser();
                await runMmdc();
            }
            else {
                throw err;
            }
        }
        return outputSvgPath;
    }
    finally {
        try {
            await (0, promises_1.unlink)(tempPath);
        }
        catch {
        }
    }
}
//# sourceMappingURL=mermaid-to-png.js.map