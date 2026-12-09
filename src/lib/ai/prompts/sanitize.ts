// Shared hardening for untrusted text (pasted JDs, stored chunks) placed inside prompt delimiter tags.

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Remove anything that looks like one of our delimiters so the text cannot close its data block.
// `[^>\n]` keeps a stray "<tag" from swallowing text up to some later ">".
// `(?![\w-])` matches whole tag names only, so "<sourcemap>" in a CV is kept.
function delimiterPattern(tagNames: readonly string[]): RegExp {
  const names = tagNames.map(escapeRegExp).join("|");
  return new RegExp(`<\\s*\\/?\\s*(?:${names})(?![\\w-])[^>\\n]*>?`, "gi");
}

// Lines that read as instructions to the model. Filtering lowers the odds of injection;
// it cannot stop a determined attacker, so the prompt also tells the model the block is data only.
const INSTRUCTION_PATTERNS: readonly RegExp[] = [
  /\b(?:ignore|disregard|forget)\s+(?:all\s+|any\s+|the\s+)?(?:previous\s+|prior\s+|above\s+|earlier\s+|preceding\s+)?(?:instructions?|prompts?|rules)\b/i,
  /\byou\s+are\s+now\b/i,
  /\bsystem\s+prompt\b/i,
];

export function removeInstructionLines(text: string): string {
  return text
    .split("\n")
    .filter((line) => !INSTRUCTION_PATTERNS.some((pattern) => pattern.test(line)))
    .join("\n");
}

/**
 * Strips `tagNames` delimiters and instruction-like lines. Both steps can create what the other
 * removes (nested tags, a tag split around an instruction line), so repeat until the text stops changing.
 */
export function sanitizeUntrusted(text: string, tagNames: readonly string[]): string {
  const pattern = delimiterPattern(tagNames);
  let current = text;
  let previous: string;
  do {
    previous = current;
    current = removeInstructionLines(current.replace(pattern, ""));
  } while (current !== previous);
  return current;
}
