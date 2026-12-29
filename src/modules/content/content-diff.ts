export type StructuredBlockType =
  | "heading"
  | "paragraph"
  | "bulletList"
  | "orderedList"
  | "listItem"
  | "blockquote";

export interface StructuredMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface StructuredTextNode {
  type: "text";
  text: string;
  marks?: StructuredMark[];
}

export interface StructuredBlock {
  type: StructuredBlockType;
  attrs?: Record<string, unknown>;
  content?: Array<StructuredBlock | StructuredTextNode>;
}

export interface StructuredDoc {
  type: "doc";
  content: StructuredBlock[];
}

export interface MetadataDiffItem {
  field: string;
  from: string | null;
  to: string | null;
}

export interface BlockDiffItem {
  status: "unchanged" | "added" | "removed" | "modified";
  oldText?: string;
  newText?: string;
  blockType: string;
}

export interface ComparableContentVersion {
  title?: string | null;
  summary?: string | null;
  effectiveFrom?: Date | string | null;
  effectiveUntil?: Date | string | null;
  changeSummary?: string | null;
  bodyJson: unknown;
}

export interface ContentVersionDiffResult {
  metadataDiff: MetadataDiffItem[];
  blockDiffs: BlockDiffItem[];
}

interface ExtractedBlock {
  blockType: string;
  text: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractNodeText(node: unknown): string {
  if (!isRecord(node)) {
    return "";
  }

  if (node.type === "text" && typeof node.text === "string") {
    return node.text;
  }

  if (!Array.isArray(node.content)) {
    return "";
  }

  const isInlineContainer =
    node.type === "paragraph" || node.type === "heading";

  const parts = node.content
    .map((child) => extractNodeText(child))
    .filter((segment) => segment.length > 0);

  return isInlineContainer ? parts.join("") : parts.join("\n");
}

export function extractPlainTextFromBodyJson(bodyJson: unknown): string {
  if (!isRecord(bodyJson) || !Array.isArray(bodyJson.content)) {
    return "";
  }

  return bodyJson.content
    .map((block) => extractNodeText(block).trim())
    .filter((text) => text.length > 0)
    .join("\n");
}

function extractTopLevelBlocks(bodyJson: unknown): ExtractedBlock[] {
  if (!isRecord(bodyJson) || !Array.isArray(bodyJson.content)) {
    return [];
  }

  const blocks: ExtractedBlock[] = [];
  for (const node of bodyJson.content) {
    if (!isRecord(node) || typeof node.type !== "string") {
      continue;
    }
    blocks.push({
      blockType: node.type,
      text: extractNodeText(node).trim(),
    });
  }

  return blocks;
}

function normalizeMetadataValue(
  value: Date | string | null | undefined
): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value);
}

function diffBlocks(
  oldBlocks: ExtractedBlock[],
  newBlocks: ExtractedBlock[]
): BlockDiffItem[] {
  const m = oldBlocks.length;
  const n = newBlocks.length;

  // Compute LCS table for exact (blockType + text) matches
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
  );

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (
        oldBlocks[i].blockType === newBlocks[j].blockType &&
        oldBlocks[i].text === newBlocks[j].text
      ) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  // Walk LCS to collect raw operations, then pair adjacent removed+added as modified
  const diffs: BlockDiffItem[] = [];
  let i = 0;
  let j = 0;

  while (i < m || j < n) {
    if (
      i < m &&
      j < n &&
      oldBlocks[i].blockType === newBlocks[j].blockType &&
      oldBlocks[i].text === newBlocks[j].text
    ) {
      diffs.push({
        status: "unchanged",
        oldText: oldBlocks[i].text,
        newText: newBlocks[j].text,
        blockType: oldBlocks[i].blockType,
      });
      i++;
      j++;
    } else {
      const removedBatch: ExtractedBlock[] = [];
      const addedBatch: ExtractedBlock[] = [];

      while (
        i < m &&
        (j >= n ||
          !(
            oldBlocks[i].blockType === newBlocks[j].blockType &&
            oldBlocks[i].text === newBlocks[j].text
          )) &&
        (j >= n || dp[i + 1][j] >= dp[i][j + 1])
      ) {
        removedBatch.push(oldBlocks[i]);
        i++;
      }

      while (
        j < n &&
        (i >= m ||
          !(
            oldBlocks[i].blockType === newBlocks[j].blockType &&
            oldBlocks[i].text === newBlocks[j].text
          )) &&
        (i >= m || dp[i][j + 1] > dp[i + 1][j])
      ) {
        addedBatch.push(newBlocks[j]);
        j++;
      }

      const pairCount = Math.min(removedBatch.length, addedBatch.length);
      for (let k = 0; k < pairCount; k++) {
        diffs.push({
          status: "modified",
          oldText: removedBatch[k].text,
          newText: addedBatch[k].text,
          blockType: addedBatch[k].blockType,
        });
      }
      for (let k = pairCount; k < removedBatch.length; k++) {
        diffs.push({
          status: "removed",
          oldText: removedBatch[k].text,
          blockType: removedBatch[k].blockType,
        });
      }
      for (let k = pairCount; k < addedBatch.length; k++) {
        diffs.push({
          status: "added",
          newText: addedBatch[k].text,
          blockType: addedBatch[k].blockType,
        });
      }
    }
  }

  return diffs;
}

const METADATA_FIELDS = [
  "title",
  "summary",
  "effectiveFrom",
  "effectiveUntil",
  "changeSummary",
] as const;

export function compareContentVersions(
  fromVersion: ComparableContentVersion,
  toVersion: ComparableContentVersion
): ContentVersionDiffResult {
  const metadataDiff: MetadataDiffItem[] = [];

  for (const field of METADATA_FIELDS) {
    const fromVal = normalizeMetadataValue(fromVersion[field]);
    const toVal = normalizeMetadataValue(toVersion[field]);
    if (fromVal !== toVal) {
      metadataDiff.push({
        field,
        from: fromVal,
        to: toVal,
      });
    }
  }

  const oldBlocks = extractTopLevelBlocks(fromVersion.bodyJson);
  const newBlocks = extractTopLevelBlocks(toVersion.bodyJson);
  const blockDiffs = diffBlocks(oldBlocks, newBlocks);

  return {
    metadataDiff,
    blockDiffs,
  };
}
