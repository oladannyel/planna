/**
 * Turns a stored narrative into headings, paragraphs and lists.
 *
 * Narratives are plain text from a model that sometimes adds Markdown, and
 * older ones echo the prompt's own labels ("**Paragraph 1: What was
 * accomplished.**"). Reading both here means saved reports display cleanly
 * without being generated again.
 */
export type NarrativeBlock = { type: "text"; text: string } | { type: "list"; items: string[] };

export interface NarrativeSection {
  heading: string | null;
  blocks: NarrativeBlock[];
}

const LABEL = /^paragraph\s+\d+\s*[:.-]\s*/i;
const HASH_HEADING = /^#{1,6}\s+(.+)$/;
const BOLD_START = /^\*\*(.+?)\*\*:?\s*(.*)$/;
const BULLET = /^(?:[-*•]|\d+[.)])\s+(.+)$/;
const RULE = /^(?:[-*_]\s*){3,}$/;
const MAX_HEADING_LENGTH = 80;

function plain(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(^|[\s(])\*(\S(?:[^*]*\S)?)\*(?=[\s.,;:!?)]|$)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*/g, "")
    .trim();
}

function headingText(text: string): string {
  return plain(text).replace(LABEL, "").replace(/[.:]$/, "").trim();
}

/** A line's heading and whatever follows it on the same line, or null. */
function splitHeading(line: string): { heading: string; rest: string } | null {
  const hash = HASH_HEADING.exec(line)?.[1];
  if (hash) return { heading: headingText(hash), rest: "" };

  const bold = BOLD_START.exec(line);
  const label = bold?.[1] ?? "";
  const rest = bold?.[2] ?? "";
  if (!label || label.length > MAX_HEADING_LENGTH) return null;

  // "**16 tasks** were finished" is emphasis; "**Next step.** Do this" is a heading.
  const standsAlone = rest === "" || LABEL.test(label) || /[.:]$/.test(label);
  return standsAlone || line.startsWith(`**${label}**:`)
    ? { heading: headingText(label), rest }
    : null;
}

export function parseNarrative(narrative: string): NarrativeSection[] {
  const sections: NarrativeSection[] = [];
  let section: NarrativeSection = { heading: null, blocks: [] };
  let continues = false;

  function close(): void {
    if (section.heading !== null || section.blocks.length > 0) sections.push(section);
  }

  function addText(text: string): void {
    const last = section.blocks.at(-1);
    if (continues && last?.type === "text") last.text += ` ${text}`;
    else section.blocks.push({ type: "text", text });
    continues = true;
  }

  for (const raw of narrative.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "" || RULE.test(line)) {
      continues = false;
      continue;
    }

    const found = splitHeading(line);
    if (found) {
      close();
      section = { heading: found.heading || null, blocks: [] };
      continues = false;
      if (found.rest) addText(plain(found.rest));
      continue;
    }

    const bullet = BULLET.exec(line)?.[1];
    if (bullet) {
      const last = section.blocks.at(-1);
      if (last?.type === "list") last.items.push(plain(bullet));
      else section.blocks.push({ type: "list", items: [plain(bullet)] });
      continues = false;
      continue;
    }

    addText(plain(line.replace(LABEL, "")));
  }

  close();
  return sections;
}
