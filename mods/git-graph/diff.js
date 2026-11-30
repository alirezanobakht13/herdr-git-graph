// Neovim diff tabs: Diffview (diffview-plus.nvim) on a commit, on the uncommitted
// changes, or on a commit against the repository's marked diff base. Kept free of
// `herdr` / `gpui-kit` imports so the menu and the keys build the same tab and
// Node unit tests run it directly.

// Only full object ids reach Neovim's command line, where `|` would end the command.
const objectId = (s) => typeof s === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(s);
const short = (hash) => hash.slice(0, 8);

// What tab.new runs for a diff: { folder, name, argv }, or null when a hash it
// needs isn't an object id. kind: "commit" (hash^!, against its first parent),
// "uncommitted" (index and working tree), "compare" (base..hash), "compareFork"
// (base...hash, since they diverged) or "compareWorktree" (base against the
// working tree). The base is always the left side.
export function diffTab(kind, { root, hash, base } = {}) {
  if (typeof root !== "string" || !root) return null;
  let revs, name;
  if (kind === "uncommitted") {
    revs = ""; name = "uncommitted";
  } else if (kind === "commit") {
    if (!objectId(hash)) return null;
    revs = `${hash}^!`; name = short(hash);
  } else if (kind === "compareWorktree") {
    if (!objectId(base)) return null;
    revs = base; name = `${short(base)}..uncommitted`;
  } else if (kind === "compare" || kind === "compareFork") {
    if (!objectId(base) || !objectId(hash)) return null;
    const dots = kind === "compare" ? ".." : "...";
    revs = `${base}${dots}${hash}`; name = `${short(base)}${dots}${short(hash)}`;
  } else {
    return null;
  }
  return { folder: root, name: `diff ${name}`, argv: ["nvim", "-c", revs ? `DiffviewOpen ${revs}` : "DiffviewOpen"] };
}

// The diff base, one per repository, lives in shared("git-graph.bases") as
// { [baseKey(on, root)]: hash }, so the menu popup and every graph copy see it.
export const baseKey = (on, root) => JSON.stringify([on ?? null, root]);

// The repository's base, or null (also for a stored value that isn't an object id).
export function baseOf(bases, key) {
  const hash = bases && typeof bases === "object" ? bases[key] : null;
  return objectId(hash) ? hash : null;
}

// A copy of bases with key set to hash, or without key when hash is null.
export function withBase(bases, key, hash) {
  const next = { ...(bases && typeof bases === "object" ? bases : {}) };
  if (hash == null) delete next[key];
  else next[key] = hash;
  return next;
}
