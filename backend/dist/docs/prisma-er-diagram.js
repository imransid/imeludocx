"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SPLIT_ER_TABLE_THRESHOLD = void 0;
exports.findPrismaSchemaPath = findPrismaSchemaPath;
exports.findModularSchemaDir = findModularSchemaDir;
exports.loadModularSchemaContent = loadModularSchemaContent;
exports.readSchemaContent = readSchemaContent;
exports.parsePrismaSchema = parsePrismaSchema;
exports.getThemedErDiagram = getThemedErDiagram;
exports.getThemedErDiagramForPng = getThemedErDiagramForPng;
exports.generateMermaidEr = generateMermaidEr;
exports.getEntityToDomainMap = getEntityToDomainMap;
exports.getModelsOrderedByDomain = getModelsOrderedByDomain;
exports.generateHighLevelDomainDiagram = generateHighLevelDomainDiagram;
exports.generateLayeredErDiagram = generateLayeredErDiagram;
exports.generateErDiagramForDomain = generateErDiagramForDomain;
exports.generateAllDomainErDiagrams = generateAllDomainErDiagrams;
exports.generateRelationshipSummary = generateRelationshipSummary;
exports.groupEntitiesByDomain = groupEntitiesByDomain;
exports.generateDomainExplanation = generateDomainExplanation;
exports.formatDatabaseDocumentation = formatDatabaseDocumentation;
exports.formatFullErDocumentation = formatFullErDocumentation;
exports.formatErDiagramMarkdown = formatErDiagramMarkdown;
exports.generateErDiagramFromProject = generateErDiagramFromProject;
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const SCHEMA_RELATIVE_PATHS = [
    "prisma/schema.prisma",
    "backend/prisma/schema.prisma",
    "server/prisma/schema.prisma",
    "api/prisma/schema.prisma",
    "schema.prisma",
];
const MODULAR_SCHEMA_DIRS = [
    "prisma/schema",
    "backend/prisma/schema",
    "server/prisma/schema",
    "api/prisma/schema",
];
async function findPrismaSchemaPath(projectRoot) {
    const normalizedRoot = projectRoot.replace(/\/+$/, "");
    for (const rel of SCHEMA_RELATIVE_PATHS) {
        const full = (0, node_path_1.join)(normalizedRoot, rel);
        try {
            await (0, promises_1.access)(full);
            return full;
        }
        catch {
            continue;
        }
    }
    return null;
}
async function findModularSchemaDir(projectRoot) {
    const normalizedRoot = projectRoot.replace(/\/+$/, "");
    for (const rel of MODULAR_SCHEMA_DIRS) {
        const full = (0, node_path_1.join)(normalizedRoot, rel);
        try {
            await (0, promises_1.readdir)(full);
            return full;
        }
        catch {
            continue;
        }
    }
    return null;
}
async function loadModularSchemaContent(schemaDir) {
    let entries;
    try {
        entries = await (0, promises_1.readdir)(schemaDir, { withFileTypes: true });
    }
    catch {
        return null;
    }
    const prismaFiles = entries
        .filter((e) => e.isFile() && e.name.endsWith(".prisma"))
        .map((e) => e.name)
        .sort();
    if (prismaFiles.length === 0)
        return null;
    const paths = [];
    const parts = [];
    for (const name of prismaFiles) {
        const full = (0, node_path_1.join)(schemaDir, name);
        try {
            const content = await (0, promises_1.readFile)(full, "utf8");
            paths.push(full);
            parts.push(`// === ${name} ===\n${content}`);
        }
        catch {
            continue;
        }
    }
    if (parts.length === 0)
        return null;
    return { content: parts.join("\n\n"), paths };
}
async function readSchemaContent(schemaPath) {
    return (0, promises_1.readFile)(schemaPath, "utf8");
}
function parsePrismaSchema(content) {
    const models = [];
    const lines = content.split(/\r?\n/);
    const modelNames = new Set();
    for (const line of lines) {
        const m = line.match(/^\s*model\s+(\w+)\s*\{/);
        if (m)
            modelNames.add(m[1]);
    }
    let i = 0;
    while (i < lines.length) {
        const modelMatch = lines[i].match(/^\s*model\s+(\w+)\s*\{/);
        if (modelMatch) {
            const modelName = modelMatch[1];
            const fields = [];
            const relations = [];
            let tableName = null;
            let braceCount = 1;
            i++;
            while (i < lines.length && braceCount > 0) {
                const line = lines[i];
                const trimmed = line.trim();
                for (const c of line) {
                    if (c === "{")
                        braceCount++;
                    if (c === "}")
                        braceCount--;
                }
                const mapMatch = trimmed.match(/^@@map\s*\(\s*["']([^"']+)["']\s*\)/);
                if (mapMatch) {
                    tableName = mapMatch[1];
                    i++;
                    continue;
                }
                if (trimmed.startsWith("@@") ||
                    trimmed === "" ||
                    trimmed.startsWith("//") ||
                    trimmed.startsWith("/*")) {
                    i++;
                    continue;
                }
                const relationMatch = trimmed.match(/^(\w+)\s+(\w+)\??\s+@relation\s*\(\s*fields:\s*\[\s*(\w+)\s*\],\s*references:\s*\[\s*(\w+)\s*](?:,\s*onDelete:\s*(\w+))?\s*\)/);
                if (relationMatch) {
                    const [, fieldName, targetModel, fromField, referencesField, onDelete,] = relationMatch;
                    relations.push({
                        fieldName,
                        targetModel,
                        fromField,
                        referencesField,
                        onDelete: onDelete || undefined,
                    });
                    i++;
                    continue;
                }
                const fieldMatch = trimmed.match(/^(\w+)\s+(\w+(?:\?|\[\])?)\s*(.*)$/);
                if (fieldMatch && !trimmed.startsWith("//")) {
                    const [, name, type, rest] = fieldMatch;
                    const isRelationLine = /@relation\s*\(/.test(rest);
                    const scalarType = type.replace(/\?$|\[\]$/, "");
                    if (modelNames.has(scalarType) || isRelationLine) {
                        i++;
                        continue;
                    }
                    const isOptional = type.endsWith("?");
                    const isId = /@id\b/.test(rest);
                    const isUnique = /@unique\b/.test(rest);
                    if (scalarType !== "") {
                        fields.push({
                            name,
                            type: scalarType,
                            isId,
                            isOptional,
                            isUnique,
                        });
                    }
                }
                i++;
            }
            for (const rel of relations) {
                const fkField = fields.find((f) => f.name === rel.fromField);
                rel.isOneToOne = fkField?.isUnique ?? false;
            }
            models.push({ name: modelName, tableName, fields, relations });
            continue;
        }
        i++;
    }
    return { models };
}
function mermaidId(s) {
    return s.replace(/\s+/g, "_").replace(/"/g, "");
}
const ER_DIAGRAM_THEME = `%%{init: {'theme':'base', 'themeVariables': { 'primaryColor':'#e8e8e8', 'primaryTextColor':'#2d2d2d', 'primaryBorderColor':'#6b6b6b', 'lineColor':'#e0e0e0', 'secondaryColor':'#f5f5f5', 'tertiaryColor':'#fff', 'background':'#1e1e1e' }}}%%
`;
const ER_DIAGRAM_THEME_PNG = `%%{init: {'theme':'base', 'themeVariables': { 'primaryColor':'#f8f9fa', 'primaryTextColor':'#1a1a1a', 'primaryBorderColor':'#495057', 'lineColor':'#212529', 'secondaryColor':'#e9ecef', 'tertiaryColor':'#dee2e6', 'background':'#ffffff', 'attributeBackgroundColorOdd':'#ffffff', 'attributeBackgroundColorEven':'#f1f3f5' }}}%%
`;
function toErEntityName(name) {
    return name.toUpperCase();
}
function wrapErWithTheme(mermaidBody, themeInit) {
    const firstLine = mermaidBody.split("\n")[0];
    const rest = mermaidBody.includes("\n")
        ? mermaidBody.slice(mermaidBody.indexOf("\n") + 1)
        : "";
    return themeInit + firstLine + "\n" + rest;
}
function getThemedErDiagram(mermaidBody) {
    return wrapErWithTheme(mermaidBody, ER_DIAGRAM_THEME);
}
function getThemedErDiagramForPng(mermaidBody) {
    return wrapErWithTheme(mermaidBody, ER_DIAGRAM_THEME_PNG);
}
function formatType(t) {
    const lower = t.toLowerCase();
    if (lower === "string")
        return "string";
    if (lower === "int" || lower === "bigint")
        return "int";
    if (lower === "float" || lower === "decimal")
        return "float";
    if (lower === "boolean")
        return "boolean";
    if (lower === "datetime")
        return "datetime";
    if (lower === "json")
        return "json";
    if (lower === "bytes")
        return "bytes";
    return lower;
}
function generateMermaidEr(parsed) {
    const lines = ["erDiagram"];
    const modelNames = new Set(parsed.models.map((m) => m.name));
    for (const model of parsed.models) {
        for (const rel of model.relations) {
            if (!modelNames.has(rel.targetModel))
                continue;
            const left = toErEntityName(rel.targetModel);
            const right = toErEntityName(model.name);
            const label = rel.fieldName;
            const cardinality = rel.isOneToOne ? "||--||" : "||--o{";
            lines.push(`    ${left} ${cardinality} ${right} : "${mermaidId(label)}"`);
        }
    }
    for (const model of parsed.models) {
        lines.push(`    ${toErEntityName(model.name)} {`);
        for (const f of model.fields) {
            const type = formatType(f.type);
            const pk = f.isId ? " PK" : "";
            const uk = f.isUnique && !f.isId ? " UK" : "";
            lines.push(`        ${type} ${mermaidId(f.name)}${pk}${uk}`);
        }
        lines.push("    }");
    }
    return lines.join("\n");
}
const DOMAIN_ORDER = [
    "Authentication",
    "User Domain",
    "Profile",
    "Programs",
    "Tasks",
    "Community",
    "Community / Chat",
    "Content",
    "Notification",
    "Notifications",
    "Commerce",
    "Payments / Promo",
    "Support",
    "Announcements",
    "Onboarding",
    "Projects",
    "Documentation",
    "Memory & Preferences",
    "Improvement",
    "Other",
];
function getDomainExplanationParagraph(g) {
    return `${g.description}. Entities: **${g.entities.join("**, **")}**.`;
}
function getEntityToDomainMap(parsed) {
    const groups = groupEntitiesByDomain(parsed);
    const map = new Map();
    for (const g of groups) {
        for (const e of g.entities) {
            map.set(e, g.name);
        }
    }
    return map;
}
function getModelsOrderedByDomain(parsed) {
    const groups = groupEntitiesByDomain(parsed);
    const order = new Map();
    DOMAIN_ORDER.forEach((d, i) => order.set(d, i));
    const sortedGroups = [...groups].sort((a, b) => (order.get(a.name) ?? 99) - (order.get(b.name) ?? 99));
    const modelByName = new Map(parsed.models.map((m) => [m.name, m]));
    const out = [];
    for (const g of sortedGroups) {
        for (const name of g.entities) {
            const m = modelByName.get(name);
            if (m)
                out.push(m);
        }
    }
    return out;
}
function generateHighLevelDomainDiagram(parsed) {
    const groups = groupEntitiesByDomain(parsed);
    const entityToDomain = getEntityToDomainMap(parsed);
    const modelNames = new Set(parsed.models.map((m) => m.name));
    const safeId = (s) => s.replace(/\s+/g, "_").replace(/\//g, "_").replace(/-/g, "_");
    const domainPairs = new Set();
    for (const model of parsed.models) {
        const fromDomain = entityToDomain.get(model.name) ?? "Other";
        for (const rel of model.relations) {
            if (!modelNames.has(rel.targetModel))
                continue;
            const toDomain = entityToDomain.get(rel.targetModel) ?? "Other";
            if (fromDomain !== toDomain) {
                domainPairs.add(`${safeId(fromDomain)}-->${safeId(toDomain)}`);
            }
        }
    }
    const lines = ["flowchart TB"];
    for (const g of groups) {
        const id = safeId(g.name);
        const label = g.entities.length <= 3
            ? `${g.name}<br/>${g.entities.join(", ")}`
            : `${g.name}<br/>${g.entities.slice(0, 2).join(", ")} +${g.entities.length - 2}`;
        lines.push(`  ${id}["${label}"]`);
    }
    for (const pair of domainPairs) {
        lines.push(`  ${pair}`);
    }
    return lines.join("\n");
}
function generateLayeredErDiagram(parsed) {
    const modelNames = new Set(parsed.models.map((m) => m.name));
    const ordered = getModelsOrderedByDomain(parsed);
    const lines = ["erDiagram"];
    for (const model of parsed.models) {
        for (const rel of model.relations) {
            if (!modelNames.has(rel.targetModel))
                continue;
            const left = toErEntityName(rel.targetModel);
            const right = toErEntityName(model.name);
            const label = rel.fieldName;
            const cardinality = rel.isOneToOne ? "||--||" : "||--o{";
            lines.push(`    ${left} ${cardinality} ${right} : "${mermaidId(label)}"`);
        }
    }
    for (const model of ordered) {
        lines.push(`    ${toErEntityName(model.name)} {`);
        for (const f of model.fields) {
            const type = formatType(f.type);
            const pk = f.isId ? " PK" : "";
            const uk = f.isUnique && !f.isId ? " UK" : "";
            lines.push(`        ${type} ${mermaidId(f.name)}${pk}${uk}`);
        }
        lines.push("    }");
    }
    return lines.join("\n");
}
function generateErDiagramForDomain(parsed, domainGroup) {
    const entitySet = new Set(domainGroup.entities);
    const modelByName = new Map(parsed.models.map((m) => [m.name, m]));
    const modelsInDomain = domainGroup.entities
        .map((name) => modelByName.get(name))
        .filter((m) => m != null);
    const lines = ["erDiagram"];
    for (const model of modelsInDomain) {
        for (const rel of model.relations) {
            if (!entitySet.has(rel.targetModel) || !entitySet.has(model.name))
                continue;
            const cardinality = rel.isOneToOne ? "||--||" : "||--o{";
            lines.push(`    ${toErEntityName(rel.targetModel)} ${cardinality} ${toErEntityName(model.name)} : "${mermaidId(rel.fieldName)}"`);
        }
    }
    for (const model of modelsInDomain) {
        lines.push(`    ${toErEntityName(model.name)} {`);
        for (const f of model.fields) {
            const type = formatType(f.type);
            const pk = f.isId ? " PK" : "";
            const uk = f.isUnique && !f.isId ? " UK" : "";
            lines.push(`        ${type} ${mermaidId(f.name)}${pk}${uk}`);
        }
        lines.push("    }");
    }
    return lines.join("\n");
}
function generateAllDomainErDiagrams(parsed) {
    const groups = groupEntitiesByDomain(parsed);
    return groups
        .filter((g) => g.entities.length > 0)
        .map((g) => ({
        domainName: g.name,
        mermaid: generateErDiagramForDomain(parsed, g),
    }))
        .filter((d) => d.mermaid.includes("{") && d.mermaid.includes("}"));
}
function generateRelationshipSummary(parsed) {
    const modelNames = new Set(parsed.models.map((m) => m.name));
    const rows = [];
    for (const model of parsed.models) {
        for (const rel of model.relations) {
            if (!modelNames.has(rel.targetModel))
                continue;
            const relType = rel.isOneToOne ? "One-to-One" : "One-to-Many";
            const desc = rel.isOneToOne
                ? `${rel.targetModel} has one ${model.name} (${rel.fieldName})`
                : `${rel.targetModel} has many ${model.name} (${rel.fieldName})`;
            rows.push({
                from: rel.targetModel,
                to: model.name,
                type: relType,
                description: desc,
            });
        }
    }
    return rows;
}
function groupEntitiesByDomain(parsed) {
    const names = parsed.models.map((m) => m.name);
    const groups = [];
    const assigned = new Set();
    const patterns = [
        {
            pattern: /^User$/i,
            domain: "Authentication",
            description: "User identity and authentication",
        },
        {
            pattern: /^Profile$/i,
            domain: "User Domain",
            description: "User profile and extended user data",
        },
        {
            pattern: /^Program/i,
            domain: "Programs",
            description: "Programs, enrollments, and program pricing",
        },
        {
            pattern: /^ProgramPrice/i,
            domain: "Programs",
            description: "Program pricing",
        },
        {
            pattern: /^Task/i,
            domain: "Tasks",
            description: "Tasks and task progress",
        },
        {
            pattern: /^Chat/i,
            domain: "Community / Chat",
            description: "Chat and messaging",
        },
        {
            pattern: /^Leaderboard/i,
            domain: "Community",
            description: "Leaderboards and rankings",
        },
        {
            pattern: /^Community/i,
            domain: "Community",
            description: "Community features",
        },
        {
            pattern: /^Notification/i,
            domain: "Notification",
            description: "User notifications",
        },
        {
            pattern: /^Content/i,
            domain: "Content",
            description: "Content and media",
        },
        {
            pattern: /^Support/i,
            domain: "Support",
            description: "Support and tickets",
        },
        {
            pattern: /^PromoCode|Promo/i,
            domain: "Commerce",
            description: "Promo codes and commerce",
        },
        {
            pattern: /^Announcement/i,
            domain: "Announcements",
            description: "Announcements",
        },
        {
            pattern: /^Onboarding/i,
            domain: "Onboarding",
            description: "Onboarding flow",
        },
        { pattern: /^Rbms/i, domain: "Commerce", description: "RBMS or billing" },
        {
            pattern: /^Project$/i,
            domain: "Projects",
            description: "Projects and configuration",
        },
        {
            pattern: /^DocPage/i,
            domain: "Documentation",
            description: "Generated documentation pages",
        },
        {
            pattern: /^Memory/i,
            domain: "Memory & Preferences",
            description: "Agent memory and preferences",
        },
        {
            pattern: /^ImprovementLog/i,
            domain: "Improvement",
            description: "Improvement and feedback logs",
        },
    ];
    const byDomain = new Map();
    for (const name of names) {
        let placed = false;
        for (const { pattern, domain } of patterns) {
            if (pattern.test(name)) {
                if (!byDomain.has(domain))
                    byDomain.set(domain, []);
                byDomain.get(domain).push(name);
                assigned.add(name);
                placed = true;
                break;
            }
        }
        if (!placed) {
            if (!byDomain.has("Other"))
                byDomain.set("Other", []);
            byDomain.get("Other").push(name);
            assigned.add(name);
        }
    }
    for (const { pattern, domain, description } of patterns) {
        const entities = byDomain.get(domain);
        if (entities && entities.length > 0) {
            groups.push({ name: domain, description, entities });
        }
    }
    if (byDomain.has("Other") && byDomain.get("Other").length > 0) {
        groups.push({
            name: "Other",
            description: "Other entities",
            entities: byDomain.get("Other"),
        });
    }
    return groups;
}
function generateDomainExplanation(parsed) {
    const groups = groupEntitiesByDomain(parsed);
    const lines = [];
    for (const g of groups) {
        lines.push(`- **${g.name}**: ${g.description}. Entities: ${g.entities.join(", ")}.`);
    }
    return lines.join("\n");
}
exports.SPLIT_ER_TABLE_THRESHOLD = 15;
function sanitizeDiagramName(name) {
    const s = name.replace(/\s+/g, "-").replace(/[^a-zA-Z0-9-]/g, "").toLowerCase();
    return s || "diagram";
}
function formatDatabaseDocumentation(parsed, options) {
    const highLevel = generateHighLevelDomainDiagram(parsed);
    const fullEr = generateLayeredErDiagram(parsed);
    const domainDiagrams = generateAllDomainErDiagrams(parsed);
    const summary = generateRelationshipSummary(parsed);
    const domains = groupEntitiesByDomain(parsed);
    const projectName = options?.projectName ?? "System";
    const schemaNote = options?.schemaSource
        ? `Schema source: \`${options.schemaSource}\` (modular or single file).\n`
        : "";
    let out = `# Database Architecture — ${projectName}

This document describes the database model for **${projectName}**, derived from the Prisma schema.
${schemaNote}

---

## 1. High-Level Database Domain Diagram

The following diagram shows **logical domains** and how they relate. Each box is a domain; arrows indicate that at least one entity in the source domain references an entity in the target domain.

\`\`\`mermaid
${highLevel}
\`\`\`

---
`;
    if (domainDiagrams.length > 0) {
        out += `## 2. ER Diagrams by Domain (PNG-style)

Each diagram below shows one **domain** (like the User Domain / Program Domain layout). Use these for export to PNG or for a clear per-domain view. Styling uses neutral grey boxes and crow's foot notation.

`;
        for (const { domainName, mermaid } of domainDiagrams) {
            out += `### ${domainName}

\`\`\`mermaid
${wrapErWithTheme(mermaid, ER_DIAGRAM_THEME)}
\`\`\`

`;
        }
        out += `---
`;
    }
    out += `
## ${domainDiagrams.length > 0 ? "3" : "2"}. Detailed Full ER Diagram

Entities are grouped by domain. The diagram uses **crow's foot notation**: one-to-one (\`||--||\`) and one-to-many (\`||--o{\`). Export to PNG for a single combined diagram.

\`\`\`mermaid
${wrapErWithTheme(fullEr, ER_DIAGRAM_THEME)}
\`\`\`

---

## ${domainDiagrams.length > 0 ? "4" : "3"}. Table Relationship Summary

| From (Parent) | To (Child) | Relationship | Description |
|---------------|------------|--------------|-------------|
`;
    for (const row of summary) {
        out += `| ${row.from} | ${row.to} | ${row.type} | ${row.description} |\n`;
    }
    if (summary.length === 0) {
        out += `| — | — | — | No relations. |\n`;
    }
    const secDomain = domainDiagrams.length > 0 ? "5" : "4";
    const secLegend = domainDiagrams.length > 0 ? "6" : "5";
    out += `
---

## ${secDomain}. Domain Explanations

`;
    for (const g of domains) {
        out += `### ${g.name}\n\n${getDomainExplanationParagraph(g)}\n\n`;
    }
    out += `---

## ${secLegend}. Legend (crow's foot notation)

| Symbol | Meaning |
|--------|---------|
| PK | Primary key |
| UK | Unique |
| \`||--||\` | One-to-one (exactly one on both sides) |
| \`||--o{\` | One-to-many (one parent, zero or many children) |
`;
    return out;
}
function formatFullErDocumentation(parsed, options) {
    const mermaid = generateLayeredErDiagram(parsed);
    const summary = generateRelationshipSummary(parsed);
    const domains = groupEntitiesByDomain(parsed);
    const explanation = generateDomainExplanation(parsed);
    const title = options?.title ?? "Database ER Diagram";
    const schemaNote = options?.schemaSource
        ? `\nGenerated from Prisma schema: \`${options.schemaSource}\`.\n`
        : "\nGenerated from Prisma schema.\n";
    let out = `# ${title}
${schemaNote}

## 1. Mermaid ER Diagram

\`\`\`mermaid
${mermaid}
\`\`\`

## 2. Table Relationship Summary

| From (Parent) | To (Child) | Relationship | Description |
|---------------|------------|--------------|-------------|
`;
    for (const row of summary) {
        out += `| ${row.from} | ${row.to} | ${row.type} | ${row.description} |\n`;
    }
    if (summary.length === 0) {
        out += `| — | — | — | No relations (single table or no FKs). |\n`;
    }
    out += `
## 3. Entities by Domain

| Domain | Description | Entities |
|--------|-------------|----------|
`;
    for (const g of domains) {
        out += `| ${g.name} | ${g.description} | ${g.entities.join(", ")} |\n`;
    }
    out += `
## 4. Key Database Entities (Summary)

${explanation}

## Legend

| Symbol | Meaning |
|--------|---------|
| PK | Primary key |
| UK | Unique |
| \`||--o{\` | One-to-many |
`;
    return out;
}
function formatErDiagramMarkdown(mermaid, schemaPath) {
    const title = "# Database ER Diagram";
    const intro = schemaPath != null
        ? `\nGenerated from \`${schemaPath}\`.\n`
        : "\nGenerated from Prisma schema.\n";
    return `${title}
${intro}

\`\`\`mermaid
${mermaid}
\`\`\`

## Legend

| Symbol | Meaning |
|--------|---------|
| PK | Primary key |
| UK | Unique |
| \`||--o{\` | One-to-many |
`;
}
async function generateErDiagramFromProject(projectRoot, options) {
    const rootNorm = projectRoot.replace(/\/+$/, "");
    let content;
    let schemaPath;
    const modularDir = await findModularSchemaDir(projectRoot);
    const modular = modularDir
        ? await loadModularSchemaContent(modularDir)
        : null;
    if (modular && modular.paths.length > 0) {
        content = modular.content;
        schemaPath = modular.paths.length === 1 ? modular.paths[0] : modularDir;
    }
    else {
        const singlePath = await findPrismaSchemaPath(projectRoot);
        if (!singlePath)
            return null;
        content = await readSchemaContent(singlePath);
        schemaPath = singlePath;
    }
    const parsed = parsePrismaSchema(content);
    if (parsed.models.length === 0)
        return null;
    const mermaid = generateMermaidEr(parsed);
    const layeredEr = generateLayeredErDiagram(parsed);
    const relPath = (0, node_path_1.relative)(rootNorm, schemaPath) || "prisma/schema.prisma";
    const usedModular = !!(modular && modular.paths.length > 0);
    const schemaSourceLabel = usedModular
        ? relPath.replace(/\/?$/, "") + "/*.prisma"
        : relPath;
    const markdown = options?.fullDocumentation !== false
        ? formatDatabaseDocumentation(parsed, {
            schemaSource: schemaSourceLabel,
            projectName: options?.projectName,
        })
        : formatErDiagramMarkdown(mermaid, relPath);
    const useSplit = parsed.models.length > exports.SPLIT_ER_TABLE_THRESHOLD;
    const domainDiagrams = generateAllDomainErDiagrams(parsed);
    const highLevel = generateHighLevelDomainDiagram(parsed);
    const diagramsForPng = useSplit
        ? [
            { name: "high-level", mermaid: highLevel },
            ...domainDiagrams.map((d) => ({
                name: sanitizeDiagramName(d.domainName),
                mermaid: d.mermaid,
            })),
        ]
        : [{ name: "", mermaid: layeredEr }];
    return { mermaid: layeredEr, markdown, schemaPath, diagramsForPng };
}
//# sourceMappingURL=prisma-er-diagram.js.map