// Pure keyboard navigation and in-graph find helpers for Git Graph.
// Kept free of `herdr` / `gpui-kit` imports so Node unit tests run them directly.

// Case-insensitive substring search over loaded commits: matches commit subject,
// commit hash (excluding the synthetic uncommitted "*" row), and visible ref
// names (local branches, visible remote branches, tags, detached HEAD) from
// `labelsMap`. Deliberately excludes author names and hidden remote branches.
export function matchCommits(commits, labelsMap, query) {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q || !Array.isArray(commits) || commits.length === 0) return [];
  const matches = [];
  for (let i = 0; i < commits.length; i++) {
    const commit = commits[i];
    if (commit.subject && commit.subject.toLowerCase().includes(q)) {
      matches.push(i);
      continue;
    }
    if (!commit.uncommitted && commit.hash && commit.hash.toLowerCase().includes(q)) {
      matches.push(i);
      continue;
    }
    const labels = labelsMap?.get(commit.hash) ?? [];
    let refHit = false;
    for (const label of labels) {
      for (const part of label.parts ?? []) {
        if (part.name && part.name.toLowerCase().includes(q)) {
          refHit = true;
          break;
        }
      }
      if (refHit) break;
    }
    if (refHit) matches.push(i);
  }
  return matches;
}

// Picks the next (step > 0), previous (step < 0), or nearest current/following
// (step === 0, for live typing) commit index from a sorted `matches` array,
// wrapping around list boundaries. Returns -1 when there are no matches.
export function stepMatch(matches, cursorIndex, step = 1) {
  if (!Array.isArray(matches) || matches.length === 0) return -1;
  const at = Number.isFinite(cursorIndex) ? cursorIndex : -1;
  if (step === 0) {
    if (at >= 0 && matches.includes(at)) return at;
    const after = matches.find((idx) => idx >= Math.max(0, at));
    return after !== undefined ? after : matches[0];
  }
  if (step > 0) {
    const next = matches.find((idx) => idx > at);
    return next !== undefined ? next : matches[0];
  }
  for (let i = matches.length - 1; i >= 0; i--) {
    if (matches[i] < at) return matches[i];
  }
  return matches[matches.length - 1];
}

// 1-based ordinal of `cursorIndex` within `matches`, or 0 if not on a match.
export function matchOrdinal(matches, cursorIndex) {
  if (!Array.isArray(matches) || matches.length === 0) return 0;
  const pos = matches.indexOf(cursorIndex);
  return pos >= 0 ? pos + 1 : 0;
}

// Keeps the cursor anchored to `cursorKey` across refreshes if it still exists,
// otherwise falls back to the nearest remaining commit row (or row 0 initially).
export function resolveCursor(commits, hasMore, cursorKey, prevIndex = 0) {
  const count = Array.isArray(commits) ? commits.length : 0;
  if (count === 0) return { key: null, index: -1 };
  if (cursorKey === "more") {
    return hasMore ? { key: "more", index: count } : { key: commits[count - 1].hash, index: count - 1 };
  }
  if (cursorKey) {
    const at = commits.findIndex((c) => c.hash === cursorKey);
    if (at >= 0) return { key: cursorKey, index: at };
  }
  const base = Number.isFinite(prevIndex) && prevIndex >= 0 ? prevIndex : 0;
  const clamped = Math.max(0, Math.min(count - 1, base));
  return { key: commits[clamped].hash, index: clamped };
}

// Clamped row movement within [0, total - 1].
export function moveIndex(total, current, delta) {
  if (!Number.isFinite(total) || total <= 0) return -1;
  if (!Number.isFinite(current) || current < 0) return delta >= 0 ? 0 : total - 1;
  return Math.max(0, Math.min(total - 1, current + delta));
}

// Half-page jump size derived from visible list height and row height.
export function halfPageStep(listHeight, rowH) {
  if (!Number.isFinite(listHeight) || !Number.isFinite(rowH) || listHeight <= 0 || rowH <= 0) return 10;
  return Math.max(1, Math.floor(Math.floor(listHeight / rowH) / 2));
}
