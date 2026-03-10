export type DocCategory = 'release' | 'backend' | 'frontend' | 'technical';
export declare const DOC_CATEGORIES: {
    key: DocCategory;
    label: string;
    emoji: string;
}[];
export type ImeluDocxConfig = {
    srcDir: string;
    docsDir: string;
    includePatterns: string[];
    excludePatterns?: string[];
    pathPrefix: string;
    extensions?: string[];
};
export declare const DEFAULT_IMELUDOCX_CONFIG: ImeluDocxConfig;
export declare function detectCategory(relPath: string): DocCategory;
export declare function mergeConfig(overrides?: Partial<ImeluDocxConfig> | null): ImeluDocxConfig;
