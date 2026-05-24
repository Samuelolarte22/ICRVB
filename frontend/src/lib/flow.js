/**
 * Compute the presentation flow for a hymn.
 *
 * Rules (from problem statement):
 * - When there is a SINGLE chorus (label "Coro", "Refrán", "Estribillo"),
 *   it is automatically repeated after every stanza:
 *   stanza1 -> coro -> stanza2 -> coro -> stanza3 -> coro ...
 * - When there are MULTIPLE distinct choruses (e.g. "Coro #1", "Coro #2",
 *   "Coro #3", "Coro Final", "Segundo Coro"), they are kept in the original
 *   order parsed from the source (each paired with the immediately preceding
 *   stanza), without auto-repetition.
 *
 * Long blocks are split into smaller chunks so that big-text TV projection
 * fits on screen.
 */

const MAX_LINES_PER_SLIDE = 6;

function splitBlock(block) {
  const lines = block.lines || [];
  if (lines.length <= MAX_LINES_PER_SLIDE) {
    return [{ ...block, part: 1, partsTotal: 1 }];
  }
  const out = [];
  let i = 0;
  // Try to split at empty-ish boundaries near 6 lines; for simplicity
  // just chunk every MAX_LINES_PER_SLIDE lines.
  let part = 1;
  const totalParts = Math.ceil(lines.length / MAX_LINES_PER_SLIDE);
  while (i < lines.length) {
    out.push({
      ...block,
      lines: lines.slice(i, i + MAX_LINES_PER_SLIDE),
      part,
      partsTotal: totalParts,
    });
    i += MAX_LINES_PER_SLIDE;
    part += 1;
  }
  return out;
}

export function buildFlow(blocks) {
  if (!blocks || blocks.length === 0) return [];

  const choruses = blocks.filter((b) => b.type === 'chorus');
  const uniqueLabels = [...new Set(choruses.map((c) => c.label))];

  let interleaved;

  if (choruses.length === 0) {
    interleaved = blocks;
  } else if (uniqueLabels.length === 1) {
    // Single repeating chorus
    const chorus = choruses[0];
    interleaved = [];
    for (const b of blocks) {
      if (b.type === 'stanza') {
        interleaved.push(b);
        interleaved.push(chorus);
      }
    }
    if (interleaved.length === 0) interleaved = [chorus];
  } else {
    // Multiple distinct choruses: keep original order
    interleaved = blocks;
  }

  // Now split each block into chunks of MAX_LINES_PER_SLIDE
  const flow = [];
  for (const b of interleaved) {
    for (const chunk of splitBlock(b)) {
      flow.push(chunk);
    }
  }
  return flow;
}

export function blockLabel(block) {
  if (block.type === 'chorus') {
    return block.label.toUpperCase();
  }
  return `ESTROFA ${block.label}`;
}
