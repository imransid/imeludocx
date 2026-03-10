"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractEndpoints = extractEndpoints;
exports.formatEndpointsForPrompt = formatEndpointsForPrompt;
const CONTROLLER_RE = /@Controller\s*\(\s*['"]([^'"]*)['"]\s*\)/;
const HTTP_METHOD_RE = /@(Get|Post|Put|Delete|Patch)\s*\(\s*['"]([^'"]*)['"]\s*\)|@(Get|Post|Put|Delete|Patch)\s*\(\s*\)/g;
const API_OPERATION_RE = /@ApiOperation\s*\(\s*\{\s*summary\s*:\s*['"]([^'"]*)['"]/g;
const PARAM_RE = /@Param\s*\(\s*['"]([^'"]+)['"]/g;
const BODY_RE = /@Body\s*\(\s*\)/;
const QUERY_RE = /@Query\s*\(\s*\)/;
function normalizePath(base, segment) {
    const b = base.replace(/\/+$/, '').replace(/^\//, '');
    const s = segment.replace(/^\//, '');
    if (!b && !s)
        return '/';
    if (!b)
        return '/' + s;
    if (!s)
        return '/' + b;
    return '/' + b + '/' + s;
}
function extractEndpoints(content) {
    const controllerMatch = content.match(CONTROLLER_RE);
    if (!controllerMatch)
        return null;
    const basePath = (controllerMatch[1] ?? '').trim();
    const endpoints = [];
    let match;
    HTTP_METHOD_RE.lastIndex = 0;
    while ((match = HTTP_METHOD_RE.exec(content)) !== null) {
        const method = (match[1] ?? match[3] ?? 'Get').toUpperCase();
        const segment = (match[2] ?? '').trim();
        const fullPath = normalizePath(basePath, segment);
        const start = match.index;
        const sliceAfter = content.slice(start);
        let summary;
        const before = content.slice(0, start);
        const lastApiOp = before.match(/@ApiOperation\s*\(\s*\{\s*summary\s*:\s*['"]([^'"]*)['"]/g);
        if (lastApiOp && lastApiOp.length > 0) {
            const last = lastApiOp[lastApiOp.length - 1];
            const m = last.match(/summary\s*:\s*['"]([^'"]*)['"]/);
            if (m)
                summary = m[1];
        }
        const params = [];
        const nextMethod = sliceAfter.slice(1).search(/@(Get|Post|Put|Delete|Patch)\s*\(/);
        const block = nextMethod >= 0 ? sliceAfter.slice(0, nextMethod) : sliceAfter;
        let pm;
        PARAM_RE.lastIndex = 0;
        while ((pm = PARAM_RE.exec(block)) !== null) {
            if (pm[1] && !params.includes(pm[1]))
                params.push(pm[1]);
        }
        if (BODY_RE.test(block))
            params.push('body');
        if (QUERY_RE.test(block))
            params.push('query');
        endpoints.push({
            method,
            path: fullPath,
            params: [...params],
            summary,
        });
    }
    return {
        basePath: basePath ? '/' + basePath.replace(/^\//, '') : '/',
        endpoints,
    };
}
function formatEndpointsForPrompt(extracted) {
    if (extracted.endpoints.length === 0)
        return '';
    const lines = extracted.endpoints.map((e) => {
        const params = e.params.length ? ` (${e.params.join(', ')})` : '';
        const summary = e.summary ? ` — ${e.summary}` : '';
        return `- ${e.method} ${e.path}${params}${summary}`;
    });
    return 'Detected REST endpoints:\n' + lines.join('\n') + '\n\n';
}
//# sourceMappingURL=endpoint-extractor.js.map