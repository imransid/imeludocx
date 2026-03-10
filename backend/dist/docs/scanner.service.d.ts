import type { ImeluDocxConfig, DocCategory } from './imeludocx.config';
import { type ExtractedEndpoints } from './endpoint-extractor';
export type DocCandidate = {
    path: string;
    title: string;
    sourceFile: string;
    content: string;
    contentHash: string;
    category: DocCategory;
    endpoints?: ExtractedEndpoints | null;
};
export declare function scanProject(projectRoot: string, config: ImeluDocxConfig): Promise<DocCandidate[]>;
