"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scanProject = scanProject;
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const node_crypto_1 = require("node:crypto");
const imeludocx_config_1 = require("./imeludocx.config");
const endpoint_extractor_1 = require("./endpoint-extractor");
const RELEASE_FILES = [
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
async function walkDir(dir, baseDir, out, extensions) {
    try {
        await (0, promises_1.access)(dir);
    }
    catch {
        return;
    }
    const entries = await (0, promises_1.readdir)(dir, { withFileTypes: true });
    for (const e of entries) {
        const full = (0, node_path_1.join)(dir, e.name);
        if (e.isDirectory()) {
            if (e.name !== 'node_modules' && e.name !== 'dist' && !e.name.startsWith('.')) {
                await walkDir(full, baseDir, out, extensions);
            }
        }
        else if (e.isFile() && extensions.some((ext) => e.name.endsWith(ext))) {
            out.push((0, node_path_1.relative)(baseDir, full));
        }
    }
}
function matchesPattern(relPath, includePatterns) {
    const SEGMENTS = '<<<SEG>>>';
    return includePatterns.some((p) => {
        const suffix = p.replace(/^\*\*\/?/, '').replace(/\*/g, '');
        if (relPath.endsWith(suffix))
            return true;
        const regexStr = '^' +
            p.replace(/\./g, '\\.')
                .replace(/\*\*\//g, SEGMENTS)
                .replace(/\*/g, '[^/]*')
                .replace(/<<<SEG>>>/g, '(?:[^/]+/)*') +
            '$';
        const re = new RegExp(regexStr);
        return re.test(relPath);
    });
}
function pathToDocPath(relPath, pathPrefix) {
    const withoutExt = relPath.replace(/\.[^.]+$/, '');
    const noIndex = withoutExt.replace(/\/index$/, '');
    return `${pathPrefix}/${noIndex}`.replace(/\/+/g, '/');
}
function pathToTitle(relPath) {
    const name = relPath.replace(/\.[^.]+$/, '').split('/').pop() ?? relPath;
    return name
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (s) => s.toUpperCase())
        .replace(/[-_.]/g, ' ')
        .trim();
}
function hash(content) {
    return (0, node_crypto_1.createHash)('sha256').update(content, 'utf8').digest('hex').slice(0, 16);
}
async function scanProject(projectRoot, config) {
    const srcDir = (0, node_path_1.join)(projectRoot, config.srcDir);
    const allFiles = [];
    await walkDir(srcDir, srcDir, allFiles, config.extensions ?? ['.ts', '.js']);
    for (const releaseFile of RELEASE_FILES) {
        const fullPath = (0, node_path_1.join)(srcDir, releaseFile);
        try {
            await (0, promises_1.access)(fullPath);
            if (!allFiles.includes(releaseFile)) {
                allFiles.push(releaseFile);
            }
        }
        catch {
        }
    }
    const prismaDir = (0, node_path_1.join)(srcDir, 'prisma');
    try {
        await (0, promises_1.access)(prismaDir);
        const prismaEntries = await (0, promises_1.readdir)(prismaDir, { withFileTypes: true });
        for (const e of prismaEntries) {
            if (e.isFile() && (e.name.endsWith('.prisma') || e.name.endsWith('.ts'))) {
                const rel = `prisma/${e.name}`;
                if (!allFiles.includes(rel))
                    allFiles.push(rel);
            }
        }
    }
    catch {
    }
    const candidates = [];
    const excludePatterns = config.excludePatterns ?? [];
    for (const rel of allFiles) {
        const category = (0, imeludocx_config_1.detectCategory)(rel);
        if (category !== 'release') {
            if (!matchesPattern(rel, config.includePatterns))
                continue;
        }
        if (excludePatterns.some((p) => rel.endsWith(p.replace(/^\*\*\//, ''))))
            continue;
        const fullPath = (0, node_path_1.join)(srcDir, rel);
        let content;
        try {
            content = await (0, promises_1.readFile)(fullPath, 'utf8');
        }
        catch {
            continue;
        }
        const contentHash = hash(content);
        const docPath = pathToDocPath(rel, config.pathPrefix);
        const title = pathToTitle(rel);
        const isController = /\.controller\.(ts|js)$/i.test(rel) || rel.includes('controller');
        const endpoints = isController ? (0, endpoint_extractor_1.extractEndpoints)(content) : null;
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
//# sourceMappingURL=scanner.service.js.map