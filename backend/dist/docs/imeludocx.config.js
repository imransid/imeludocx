"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_IMELUDOCX_CONFIG = exports.DOC_CATEGORIES = void 0;
exports.detectCategory = detectCategory;
exports.mergeConfig = mergeConfig;
exports.DOC_CATEGORIES = [
    { key: 'release', label: 'Release DOC', emoji: '📦' },
    { key: 'backend', label: 'BE Endpoint DOC', emoji: '🔌' },
    { key: 'frontend', label: 'FE DOC', emoji: '🎨' },
    { key: 'technical', label: 'Technical Documentation', emoji: '📘' },
];
exports.DEFAULT_IMELUDOCX_CONFIG = {
    srcDir: '.',
    docsDir: 'docs',
    includePatterns: [
        'src/**/*.controller.ts',
        'src/**/*.service.ts',
        'src/**/*.resolver.ts',
        'src/**/app.module.ts',
        'src/**/*.module.ts',
        'src/**/*.guard.ts',
        'src/**/*.middleware.ts',
        'src/**/*.pipe.ts',
        'src/**/*.filter.ts',
        'src/**/*.gateway.ts',
        'src/**/*.component.tsx',
        'src/**/*.component.ts',
        'src/**/*.page.tsx',
        'src/**/*.page.ts',
        'src/**/*.vue',
        'src/**/*.svelte',
        'prisma/**/*.prisma',
        'prisma/**/*.ts',
    ],
    excludePatterns: [],
    pathPrefix: 'api',
    extensions: ['.ts', '.tsx', '.js', '.jsx', '.vue', '.svelte', '.prisma', '.json', '.md', '.html', '.css'],
};
const RELEASE_PATTERNS = [
    /package\.json$/i,
    /changelog/i,
    /readme/i,
    /\.env\.example$/i,
    /nest-cli\.json$/i,
    /tsconfig.*\.json$/i,
    /docker/i,
    /\.prisma$/i,
    /prisma\//i,
];
const FRONTEND_PATTERNS = [
    /\.component\.(tsx?|jsx?)$/i,
    /\.page\.(tsx?|jsx?)$/i,
    /\.vue$/i,
    /\.svelte$/i,
    /renderer\./i,
    /preload\./i,
    /index\.html$/i,
    /\.css$/i,
    /\.scss$/i,
    /\.less$/i,
    /\/components?\//i,
    /\/pages?\//i,
    /\/views?\//i,
    /\/layouts?\//i,
];
function detectCategory(relPath) {
    if (RELEASE_PATTERNS.some((re) => re.test(relPath)))
        return 'release';
    if (FRONTEND_PATTERNS.some((re) => re.test(relPath)))
        return 'frontend';
    return 'backend';
}
function mergeConfig(overrides) {
    if (!overrides)
        return { ...exports.DEFAULT_IMELUDOCX_CONFIG };
    return {
        ...exports.DEFAULT_IMELUDOCX_CONFIG,
        ...overrides,
        includePatterns: overrides.includePatterns ?? exports.DEFAULT_IMELUDOCX_CONFIG.includePatterns,
        excludePatterns: overrides.excludePatterns ?? exports.DEFAULT_IMELUDOCX_CONFIG.excludePatterns,
    };
}
//# sourceMappingURL=imeludocx.config.js.map