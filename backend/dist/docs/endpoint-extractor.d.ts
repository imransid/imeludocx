export type DetectedEndpoint = {
    method: string;
    path: string;
    params: string[];
    summary?: string;
};
export type ExtractedEndpoints = {
    basePath: string;
    endpoints: DetectedEndpoint[];
};
export declare function extractEndpoints(content: string): ExtractedEndpoints | null;
export declare function formatEndpointsForPrompt(extracted: ExtractedEndpoints): string;
