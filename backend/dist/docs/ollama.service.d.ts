import { ConfigService } from '@nestjs/config';
import { type ExtractedEndpoints } from './endpoint-extractor';
import type { DocCategory } from './imeludocx.config';
export type OllamaGenerateResponse = {
    model: string;
    response: string;
    done: boolean;
    eval_count?: number;
};
export declare class OllamaService {
    private readonly config;
    private readonly logger;
    private readonly baseUrl;
    private readonly model;
    private readonly maxTokens;
    private readonly numCtx;
    constructor(config: ConfigService);
    private static readonly MAX_CODE_CHARS;
    getSystemPromptForCategory(category: DocCategory): string;
    generateDoc(code: string, systemPromptOverride?: string, endpoints?: ExtractedEndpoints | null, category?: DocCategory): Promise<string>;
    buildSystemPromptWithMemory(memoryContext: {
        key: string;
        value: string;
        type: string;
    }[], category?: DocCategory): string;
}
