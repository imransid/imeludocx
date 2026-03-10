/**
 * Doc categories for organizing generated documentation.
 */
export type DocCategory = 'release' | 'backend' | 'frontend' | 'technical';

export const DOC_CATEGORIES: { key: DocCategory; label: string; emoji: string }[] = [
  { key: 'release', label: 'Release DOC', emoji: '📦' },
  { key: 'backend', label: 'BE Endpoint DOC', emoji: '🔌' },
  { key: 'frontend', label: 'FE DOC', emoji: '🎨' },
  { key: 'technical', label: 'Technical Documentation', emoji: '📘' },
];

/**
 * Config shape for imeluDocx doc generation (per-project or defaults).
 */
export type ImeluDocxConfig = {
  srcDir: string;
  docsDir: string;
  includePatterns: string[];
  excludePatterns?: string[];
  pathPrefix: string;
  extensions?: string[];
};

export const DEFAULT_IMELUDOCX_CONFIG: ImeluDocxConfig = {
  srcDir: '.',
  docsDir: 'docs',
  includePatterns: [
    // Backend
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
    // Frontend
    'src/**/*.component.tsx',
    'src/**/*.component.ts',
    'src/**/*.page.tsx',
    'src/**/*.page.ts',
    'src/**/*.vue',
    'src/**/*.svelte',
    // Release / Config
    'prisma/**/*.prisma',
    'prisma/**/*.ts',
  ],
  excludePatterns: [],
  pathPrefix: 'api',
  extensions: ['.ts', '.tsx', '.js', '.jsx', '.vue', '.svelte', '.prisma', '.json', '.md', '.html', '.css'],
};

/**
 * Patterns used to auto-detect the category of a source file.
 */
const RELEASE_PATTERNS: RegExp[] = [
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

const FRONTEND_PATTERNS: RegExp[] = [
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

/**
 * Auto-detect doc category from the relative file path.
 */
export function detectCategory(relPath: string): DocCategory {
  if (RELEASE_PATTERNS.some((re) => re.test(relPath))) return 'release';
  if (FRONTEND_PATTERNS.some((re) => re.test(relPath))) return 'frontend';
  return 'backend';
}

export function mergeConfig(overrides?: Partial<ImeluDocxConfig> | null): ImeluDocxConfig {
  if (!overrides) return { ...DEFAULT_IMELUDOCX_CONFIG };
  return {
    ...DEFAULT_IMELUDOCX_CONFIG,
    ...overrides,
    includePatterns: overrides.includePatterns ?? DEFAULT_IMELUDOCX_CONFIG.includePatterns,
    excludePatterns: overrides.excludePatterns ?? DEFAULT_IMELUDOCX_CONFIG.excludePatterns,
  };
}
