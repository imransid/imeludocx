export type ParsedRelation = {
    fieldName: string;
    targetModel: string;
    fromField: string;
    referencesField: string;
    onDelete?: string;
    isOneToOne?: boolean;
};
export type ParsedModel = {
    name: string;
    tableName: string | null;
    fields: {
        name: string;
        type: string;
        isId: boolean;
        isOptional: boolean;
        isUnique: boolean;
    }[];
    relations: ParsedRelation[];
};
export type ParsedSchema = {
    models: ParsedModel[];
};
export type RelationshipSummaryRow = {
    from: string;
    to: string;
    type: "One-to-One" | "One-to-Many" | "Many-to-Many";
    description: string;
};
export type DomainGroup = {
    name: string;
    description: string;
    entities: string[];
};
export declare function findPrismaSchemaPath(projectRoot: string): Promise<string | null>;
export declare function findModularSchemaDir(projectRoot: string): Promise<string | null>;
export declare function loadModularSchemaContent(schemaDir: string): Promise<{
    content: string;
    paths: string[];
} | null>;
export declare function readSchemaContent(schemaPath: string): Promise<string>;
export declare function parsePrismaSchema(content: string): ParsedSchema;
export declare function getThemedErDiagram(mermaidBody: string): string;
export declare function getThemedErDiagramForPng(mermaidBody: string): string;
export declare function generateMermaidEr(parsed: ParsedSchema): string;
export declare function getEntityToDomainMap(parsed: ParsedSchema): Map<string, string>;
export declare function getModelsOrderedByDomain(parsed: ParsedSchema): ParsedModel[];
export declare function generateHighLevelDomainDiagram(parsed: ParsedSchema): string;
export declare function generateLayeredErDiagram(parsed: ParsedSchema): string;
export declare function generateErDiagramForDomain(parsed: ParsedSchema, domainGroup: DomainGroup): string;
export declare function generateAllDomainErDiagrams(parsed: ParsedSchema): {
    domainName: string;
    mermaid: string;
}[];
export declare function generateRelationshipSummary(parsed: ParsedSchema): RelationshipSummaryRow[];
export declare function groupEntitiesByDomain(parsed: ParsedSchema): DomainGroup[];
export declare function generateDomainExplanation(parsed: ParsedSchema): string;
export declare const SPLIT_ER_TABLE_THRESHOLD = 15;
export declare function formatDatabaseDocumentation(parsed: ParsedSchema, options?: {
    schemaSource?: string;
    projectName?: string;
}): string;
export declare function formatFullErDocumentation(parsed: ParsedSchema, options?: {
    schemaSource?: string;
    title?: string;
}): string;
export declare function formatErDiagramMarkdown(mermaid: string, schemaPath?: string): string;
export declare function generateErDiagramFromProject(projectRoot: string, options?: {
    fullDocumentation?: boolean;
    projectName?: string;
}): Promise<{
    mermaid: string;
    markdown: string;
    schemaPath: string;
    diagramsForPng: {
        name: string;
        mermaid: string;
    }[];
} | null>;
