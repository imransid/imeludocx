/**
 * Parses a Prisma schema file and generates a Mermaid ER diagram.
 * Used when generating Technical Documentation to produce a database ER diagram.
 */

import { readFile, access, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import type { Dirent } from "node:fs";

/** Common locations for schema.prisma relative to project root. */
const SCHEMA_RELATIVE_PATHS = [
  "prisma/schema.prisma",
  "backend/prisma/schema.prisma",
  "server/prisma/schema.prisma",
  "api/prisma/schema.prisma",
  "schema.prisma", // some repos have it at root
];

/** Modular schema folder: prisma/schema/*.prisma (multiple files combined). */
const MODULAR_SCHEMA_DIRS = [
  "prisma/schema",
  "backend/prisma/schema",
  "server/prisma/schema",
  "api/prisma/schema",
];

export type ParsedRelation = {
  fieldName: string;
  targetModel: string;
  fromField: string; // FK field on this model
  referencesField: string;
  onDelete?: string;
  isOneToOne?: boolean; // set when fromField has @unique (Prisma one-to-one)
};

export type ParsedModel = {
  name: string;
  tableName: string | null; // @@map("...")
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

/**
 * Find the first existing schema.prisma path under projectRoot.
 */
export async function findPrismaSchemaPath(
  projectRoot: string,
): Promise<string | null> {
  const normalizedRoot = projectRoot.replace(/\/+$/, "");
  for (const rel of SCHEMA_RELATIVE_PATHS) {
    const full = join(normalizedRoot, rel);
    try {
      await access(full);
      return full;
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * Find the first existing modular schema directory (e.g. prisma/schema) and return its full path.
 */
export async function findModularSchemaDir(
  projectRoot: string,
): Promise<string | null> {
  const normalizedRoot = projectRoot.replace(/\/+$/, "");
  for (const rel of MODULAR_SCHEMA_DIRS) {
    const full = join(normalizedRoot, rel);
    try {
      await readdir(full);
      return full;
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * Load and combine all .prisma files from a modular schema directory.
 * Returns combined content and list of source paths, or null if dir empty/unreadable.
 */
export async function loadModularSchemaContent(
  schemaDir: string,
): Promise<{ content: string; paths: string[] } | null> {
  let entries: Dirent[];
  try {
    entries = await readdir(schemaDir, { withFileTypes: true });
  } catch {
    return null;
  }
  const prismaFiles = entries
    .filter((e) => e.isFile() && e.name.endsWith(".prisma"))
    .map((e) => e.name)
    .sort();
  if (prismaFiles.length === 0) return null;
  const paths: string[] = [];
  const parts: string[] = [];
  for (const name of prismaFiles) {
    const full = join(schemaDir, name);
    try {
      const content = await readFile(full, "utf8");
      paths.push(full);
      parts.push(`// === ${name} ===\n${content}`);
    } catch {
      continue;
    }
  }
  if (parts.length === 0) return null;
  return { content: parts.join("\n\n"), paths };
}

/**
 * Read schema file content from path.
 */
export async function readSchemaContent(schemaPath: string): Promise<string> {
  return readFile(schemaPath, "utf8");
}

/**
 * Parse Prisma schema content into models with fields and relations.
 * Handles model blocks, scalar fields, @relation, @id, @@map.
 */
export function parsePrismaSchema(content: string): ParsedSchema {
  const models: ParsedModel[] = [];
  const lines = content.split(/\r?\n/);
  const modelNames = new Set<string>();
  for (const line of lines) {
    const m = line.match(/^\s*model\s+(\w+)\s*\{/);
    if (m) modelNames.add(m[1]);
  }
  let i = 0;

  while (i < lines.length) {
    const modelMatch = lines[i].match(/^\s*model\s+(\w+)\s*\{/);
    if (modelMatch) {
      const modelName = modelMatch[1];
      const fields: ParsedModel["fields"] = [];
      const relations: ParsedModel["relations"] = [];
      let tableName: string | null = null;
      let braceCount = 1;
      i++;

      while (i < lines.length && braceCount > 0) {
        const line = lines[i];
        const trimmed = line.trim();

        // Count braces
        for (const c of line) {
          if (c === "{") braceCount++;
          if (c === "}") braceCount--;
        }

        // @@map("table_name")
        const mapMatch = trimmed.match(/^@@map\s*\(\s*["']([^"']+)["']\s*\)/);
        if (mapMatch) {
          tableName = mapMatch[1];
          i++;
          continue;
        }

        // Skip @@index, @@unique, @@id, empty, comments
        if (
          trimmed.startsWith("@@") ||
          trimmed === "" ||
          trimmed.startsWith("//") ||
          trimmed.startsWith("/*")
        ) {
          i++;
          continue;
        }

        // Relation: fieldName ModelName? @relation(fields: [x], references: [y], onDelete: ...)
        const relationMatch = trimmed.match(
          /^(\w+)\s+(\w+)\??\s+@relation\s*\(\s*fields:\s*\[\s*(\w+)\s*\],\s*references:\s*\[\s*(\w+)\s*](?:,\s*onDelete:\s*(\w+))?\s*\)/,
        );
        if (relationMatch) {
          const [
            ,
            fieldName,
            targetModel,
            fromField,
            referencesField,
            onDelete,
          ] = relationMatch;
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

        // Scalar field: name Type @id? @unique? @default(...) ?
        const fieldMatch = trimmed.match(/^(\w+)\s+(\w+(?:\?|\[\])?)\s*(.*)$/);
        if (fieldMatch && !trimmed.startsWith("//")) {
          const [, name, type, rest] = fieldMatch;
          const isRelationLine = /@relation\s*\(/.test(rest);
          const scalarType = type.replace(/\?$|\[\]$/, "");
          // Skip relation fields (Model or Model[] without @relation on same line)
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

      // Mark one-to-one: FK field with @unique means exactly one parent per child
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

/**
 * Escape a string for Mermaid: no double quotes inside entity/field names.
 */
function mermaidId(s: string): string {
  return s.replace(/\s+/g, "_").replace(/"/g, "");
}

/** Mermaid init block for ER diagram in docs: dark background, light grey entity boxes, light lines. */
const ER_DIAGRAM_THEME = `%%{init: {'theme':'base', 'themeVariables': { 'primaryColor':'#e8e8e8', 'primaryTextColor':'#2d2d2d', 'primaryBorderColor':'#6b6b6b', 'lineColor':'#e0e0e0', 'secondaryColor':'#f5f5f5', 'tertiaryColor':'#fff', 'background':'#1e1e1e' }}}%%
`;

/** PNG export: light background, dark text/lines so labels and attributes are always legible in the image. */
const ER_DIAGRAM_THEME_PNG = `%%{init: {'theme':'base', 'themeVariables': { 'primaryColor':'#f8f9fa', 'primaryTextColor':'#1a1a1a', 'primaryBorderColor':'#495057', 'lineColor':'#212529', 'secondaryColor':'#e9ecef', 'tertiaryColor':'#dee2e6', 'background':'#ffffff', 'attributeBackgroundColorOdd':'#ffffff', 'attributeBackgroundColorEven':'#f1f3f5' }}}%%
`;

/** Entity name for diagram: uppercase to match reference (USER, PROGRAM, etc.). */
function toErEntityName(name: string): string {
  return name.toUpperCase();
}

function wrapErWithTheme(mermaidBody: string, themeInit: string): string {
  const firstLine = mermaidBody.split("\n")[0];
  const rest = mermaidBody.includes("\n")
    ? mermaidBody.slice(mermaidBody.indexOf("\n") + 1)
    : "";
  return themeInit + firstLine + "\n" + rest;
}

/** Themed ER diagram for markdown/docs (dark style). */
export function getThemedErDiagram(mermaidBody: string): string {
  return wrapErWithTheme(mermaidBody, ER_DIAGRAM_THEME);
}

/** Themed ER diagram for PNG export: high-contrast light theme so entity names and attributes are visible. */
export function getThemedErDiagramForPng(mermaidBody: string): string {
  return wrapErWithTheme(mermaidBody, ER_DIAGRAM_THEME_PNG);
}

/**
 * Format Prisma type for display (e.g. String -> string, DateTime -> datetime).
 */
function formatType(t: string): string {
  const lower = t.toLowerCase();
  if (lower === "string") return "string";
  if (lower === "int" || lower === "bigint") return "int";
  if (lower === "float" || lower === "decimal") return "float";
  if (lower === "boolean") return "boolean";
  if (lower === "datetime") return "datetime";
  if (lower === "json") return "json";
  if (lower === "bytes") return "bytes";
  return lower;
}

/**
 * Generate Mermaid erDiagram from parsed schema.
 */
export function generateMermaidEr(parsed: ParsedSchema): string {
  const lines: string[] = ["erDiagram"];
  const modelNames = new Set(parsed.models.map((m) => m.name));

  // Relations: crow's foot — one-to-one ||--||, one-to-many ||--o{
  for (const model of parsed.models) {
    for (const rel of model.relations) {
      if (!modelNames.has(rel.targetModel)) continue;
      const left = toErEntityName(rel.targetModel);
      const right = toErEntityName(model.name);
      const label = rel.fieldName;
      const cardinality = rel.isOneToOne ? "||--||" : "||--o{";
      lines.push(`    ${left} ${cardinality} ${right} : "${mermaidId(label)}"`);
    }
  }

  // Entity blocks with fields (entity name uppercase like reference: USER, PROGRAM)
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

/** Domain display order for layered diagrams and docs. */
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

/** Default short explanation per domain for documentation. */
function getDomainExplanationParagraph(g: DomainGroup): string {
  return `${g.description}. Entities: **${g.entities.join("**, **")}**.`;
}

/**
 * Get entity-to-domain map (entity name -> domain name).
 */
export function getEntityToDomainMap(
  parsed: ParsedSchema,
): Map<string, string> {
  const groups = groupEntitiesByDomain(parsed);
  const map = new Map<string, string>();
  for (const g of groups) {
    for (const e of g.entities) {
      map.set(e, g.name);
    }
  }
  return map;
}

/**
 * Get models ordered by domain (layered: all entities in domain A, then domain B, etc.).
 */
export function getModelsOrderedByDomain(parsed: ParsedSchema): ParsedModel[] {
  const groups = groupEntitiesByDomain(parsed);
  const order = new Map<string, number>();
  DOMAIN_ORDER.forEach((d, i) => order.set(d, i));
  const sortedGroups = [...groups].sort(
    (a, b) => (order.get(a.name) ?? 99) - (order.get(b.name) ?? 99),
  );
  const modelByName = new Map(parsed.models.map((m) => [m.name, m]));
  const out: ParsedModel[] = [];
  for (const g of sortedGroups) {
    for (const name of g.entities) {
      const m = modelByName.get(name);
      if (m) out.push(m);
    }
  }
  return out;
}

/**
 * Generate high-level database domain architecture diagram (Mermaid flowchart).
 * One node per domain; edges indicate relations between domains.
 */
export function generateHighLevelDomainDiagram(parsed: ParsedSchema): string {
  const groups = groupEntitiesByDomain(parsed);
  const entityToDomain = getEntityToDomainMap(parsed);
  const modelNames = new Set(parsed.models.map((m) => m.name));

  const safeId = (s: string) =>
    s.replace(/\s+/g, "_").replace(/\//g, "_").replace(/-/g, "_");

  // Collect cross-domain relations: (fromDomain, toDomain)
  const domainPairs = new Set<string>();
  for (const model of parsed.models) {
    const fromDomain = entityToDomain.get(model.name) ?? "Other";
    for (const rel of model.relations) {
      if (!modelNames.has(rel.targetModel)) continue;
      const toDomain = entityToDomain.get(rel.targetModel) ?? "Other";
      if (fromDomain !== toDomain) {
        domainPairs.add(`${safeId(fromDomain)}-->${safeId(toDomain)}`);
      }
    }
  }

  const lines: string[] = ["flowchart TB"];
  for (const g of groups) {
    const id = safeId(g.name);
    const label =
      g.entities.length <= 3
        ? `${g.name}<br/>${g.entities.join(", ")}`
        : `${g.name}<br/>${g.entities.slice(0, 2).join(", ")} +${g.entities.length - 2}`;
    lines.push(`  ${id}["${label}"]`);
  }
  for (const pair of domainPairs) {
    lines.push(`  ${pair}`);
  }
  return lines.join("\n");
}

/**
 * Generate full ER diagram with entities ordered by domain (layered for readability).
 */
export function generateLayeredErDiagram(parsed: ParsedSchema): string {
  const modelNames = new Set(parsed.models.map((m) => m.name));
  const ordered = getModelsOrderedByDomain(parsed);
  const lines: string[] = ["erDiagram"];

  // Relations: crow's foot — one-to-one ||--||, one-to-many ||--o{
  for (const model of parsed.models) {
    for (const rel of model.relations) {
      if (!modelNames.has(rel.targetModel)) continue;
      const left = toErEntityName(rel.targetModel);
      const right = toErEntityName(model.name);
      const label = rel.fieldName;
      const cardinality = rel.isOneToOne ? "||--||" : "||--o{";
      lines.push(`    ${left} ${cardinality} ${right} : "${mermaidId(label)}"`);
    }
  }

  // Entity blocks in domain order (uppercase names: USER, PROGRAM)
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

/**
 * Generate one ER diagram for a single domain (PNG-style: one section like User Domain or Program Domain).
 * Only entities in the domain and relations where both ends are in the domain.
 */
export function generateErDiagramForDomain(
  parsed: ParsedSchema,
  domainGroup: DomainGroup,
): string {
  const entitySet = new Set(domainGroup.entities);
  const modelByName = new Map(parsed.models.map((m) => [m.name, m]));
  const modelsInDomain = domainGroup.entities
    .map((name) => modelByName.get(name))
    .filter((m): m is ParsedModel => m != null);

  const lines: string[] = ["erDiagram"];
  for (const model of modelsInDomain) {
    for (const rel of model.relations) {
      if (!entitySet.has(rel.targetModel) || !entitySet.has(model.name))
        continue;
      const cardinality = rel.isOneToOne ? "||--||" : "||--o{";
      lines.push(
        `    ${toErEntityName(rel.targetModel)} ${cardinality} ${toErEntityName(model.name)} : "${mermaidId(rel.fieldName)}"`,
      );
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

/**
 * Generate one ER diagram per domain (for PNG-style layout: each domain as a separate diagram).
 */
export function generateAllDomainErDiagrams(
  parsed: ParsedSchema,
): { domainName: string; mermaid: string }[] {
  const groups = groupEntitiesByDomain(parsed);
  return groups
    .filter((g) => g.entities.length > 0)
    .map((g) => ({
      domainName: g.name,
      mermaid: generateErDiagramForDomain(parsed, g),
    }))
    .filter((d) => d.mermaid.includes("{") && d.mermaid.includes("}"));
}

/**
 * Build relationship summary from parsed schema (One-to-One and One-to-Many).
 */
export function generateRelationshipSummary(
  parsed: ParsedSchema,
): RelationshipSummaryRow[] {
  const modelNames = new Set(parsed.models.map((m) => m.name));
  const rows: RelationshipSummaryRow[] = [];
  for (const model of parsed.models) {
    for (const rel of model.relations) {
      if (!modelNames.has(rel.targetModel)) continue;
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

/**
 * Group entity names by domain for documentation (heuristic by name).
 */
export function groupEntitiesByDomain(parsed: ParsedSchema): DomainGroup[] {
  const names = parsed.models.map((m) => m.name);
  const groups: DomainGroup[] = [];
  const assigned = new Set<string>();

  const patterns: { pattern: RegExp; domain: string; description: string }[] = [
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

  const byDomain = new Map<string, string[]>();
  for (const name of names) {
    let placed = false;
    for (const { pattern, domain } of patterns) {
      if (pattern.test(name)) {
        if (!byDomain.has(domain)) byDomain.set(domain, []);
        byDomain.get(domain)!.push(name);
        assigned.add(name);
        placed = true;
        break;
      }
    }
    if (!placed) {
      if (!byDomain.has("Other")) byDomain.set("Other", []);
      byDomain.get("Other")!.push(name);
      assigned.add(name);
    }
  }

  for (const { pattern, domain, description } of patterns) {
    const entities = byDomain.get(domain);
    if (entities && entities.length > 0) {
      groups.push({ name: domain, description, entities });
    }
  }
  if (byDomain.has("Other") && byDomain.get("Other")!.length > 0) {
    groups.push({
      name: "Other",
      description: "Other entities",
      entities: byDomain.get("Other")!,
    });
  }
  return groups;
}

/**
 * Generate key entities explanation (short paragraph per domain).
 */
export function generateDomainExplanation(parsed: ParsedSchema): string {
  const groups = groupEntitiesByDomain(parsed);
  const lines: string[] = [];
  for (const g of groups) {
    lines.push(
      `- **${g.name}**: ${g.description}. Entities: ${g.entities.join(", ")}.`,
    );
  }
  return lines.join("\n");
}

/** When schema has more than this many tables, split into per-domain diagrams. */
export const SPLIT_ER_TABLE_THRESHOLD = 15;

/** Sanitize domain name for file path (e.g. "User Domain" -> "user-domain"). */
function sanitizeDiagramName(name: string): string {
  const s = name.replace(/\s+/g, "-").replace(/[^a-zA-Z0-9-]/g, "").toLowerCase();
  return s || "diagram";
}

/**
 * Professional database documentation for docs/database.md.
 * Output: (1) High-level, (2) ER per domain, (3) Full ER or split note, (4) Relationship summary, (5) Domain explanations.
 */
export function formatDatabaseDocumentation(
  parsed: ParsedSchema,
  options?: { schemaSource?: string; projectName?: string },
): string {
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

  // 2. ER by domain (PNG-style: one diagram per domain, grey theme for export)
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

/**
 * Full technical documentation: Mermaid ER + Relationship Summary table + Domain explanation.
 */
export function formatFullErDocumentation(
  parsed: ParsedSchema,
  options?: { schemaSource?: string; title?: string },
): string {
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

/**
 * Generate a full Markdown document containing the Mermaid ER diagram and optional legend.
 */
export function formatErDiagramMarkdown(
  mermaid: string,
  schemaPath?: string,
): string {
  const title = "# Database ER Diagram";
  const intro =
    schemaPath != null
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

/**
 * Find Prisma schema at project root (modular prisma/schema/*.prisma or single schema.prisma),
 * parse it, and return full ER documentation (Mermaid + relationship summary + domain explanation).
 * Returns null if no schema found.
 */
export async function generateErDiagramFromProject(
  projectRoot: string,
  options?: { fullDocumentation?: boolean; projectName?: string },
): Promise<{
  mermaid: string;
  markdown: string;
  schemaPath: string;
  diagramsForPng: { name: string; mermaid: string }[];
} | null> {
  const rootNorm = projectRoot.replace(/\/+$/, "");
  let content: string;
  let schemaPath: string;

  // 1) Try modular schema first: prisma/schema/*.prisma
  const modularDir = await findModularSchemaDir(projectRoot);
  const modular = modularDir
    ? await loadModularSchemaContent(modularDir)
    : null;
  if (modular && modular.paths.length > 0) {
    content = modular.content;
    schemaPath = modular.paths.length === 1 ? modular.paths[0] : modularDir!;
  } else {
    // 2) Fall back to single schema file
    const singlePath = await findPrismaSchemaPath(projectRoot);
    if (!singlePath) return null;
    content = await readSchemaContent(singlePath);
    schemaPath = singlePath;
  }

  const parsed = parsePrismaSchema(content);
  if (parsed.models.length === 0) return null;

  const mermaid = generateMermaidEr(parsed);
  const layeredEr = generateLayeredErDiagram(parsed);
  const relPath = relative(rootNorm, schemaPath) || "prisma/schema.prisma";
  const usedModular = !!(modular && modular.paths.length > 0);
  const schemaSourceLabel = usedModular
    ? relPath.replace(/\/?$/, "") + "/*.prisma"
    : relPath;

  const markdown =
    options?.fullDocumentation !== false
      ? formatDatabaseDocumentation(parsed, {
          schemaSource: schemaSourceLabel,
          projectName: options?.projectName,
        })
      : formatErDiagramMarkdown(mermaid, relPath);

  const useSplit = parsed.models.length > SPLIT_ER_TABLE_THRESHOLD;
  const domainDiagrams = generateAllDomainErDiagrams(parsed);
  const highLevel = generateHighLevelDomainDiagram(parsed);

  const diagramsForPng: { name: string; mermaid: string }[] = useSplit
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
