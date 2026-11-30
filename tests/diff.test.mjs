// Unit tests for Neovim diff tabs and the per-repository diff base (diff.js).
// Run: node tests/diff.test.mjs
import assert from "node:assert/strict";
import { diffTab, baseKey, baseOf, withBase } from "../mods/git-graph/diff.js";

const root = "D:/work/it's a $repo & co (1) %PATH%";
const a = "285dc20a".padEnd(40, "1"), b = "f0b28a8e".padEnd(40, "2"), sha256 = "abcdef01".padEnd(64, "3");

// ---- every kind's folder, name and argv
assert.deepEqual(diffTab("commit", { root, hash: b }),
  { folder: root, name: "diff f0b28a8e", argv: ["nvim", "-c", `DiffviewOpen ${b}^!`] });
assert.deepEqual(diffTab("uncommitted", { root }),
  { folder: root, name: "diff uncommitted", argv: ["nvim", "-c", "DiffviewOpen"] });
assert.deepEqual(diffTab("compare", { root, base: a, hash: b }),
  { folder: root, name: "diff 285dc20a..f0b28a8e", argv: ["nvim", "-c", `DiffviewOpen ${a}..${b}`] });
assert.deepEqual(diffTab("compareFork", { root, base: a, hash: b }),
  { folder: root, name: "diff 285dc20a...f0b28a8e", argv: ["nvim", "-c", `DiffviewOpen ${a}...${b}`] });
assert.deepEqual(diffTab("compareWorktree", { root, base: a }),
  { folder: root, name: "diff 285dc20a..uncommitted", argv: ["nvim", "-c", `DiffviewOpen ${a}`] });
// The base stays on the left whichever commit is newer: diffTab never reorders.
assert.equal(diffTab("compare", { root, base: b, hash: a }).argv[2], `DiffviewOpen ${b}..${a}`);
// SHA-256 repositories.
assert.equal(diffTab("commit", { root, hash: sha256 }).argv[2], `DiffviewOpen ${sha256}^!`);
assert.equal(diffTab("commit", { root, hash: sha256 }).name, "diff abcdef01");

// ---- only object ids reach the command line
for (const bad of [b.slice(0, 39), b.toUpperCase(), `${b.slice(0, 39)}g`, `${b.slice(0, 38)}|q`, "*", "", null, undefined, 42]) {
  assert.equal(diffTab("commit", { root, hash: bad }), null, `commit hash ${JSON.stringify(bad)}`);
  assert.equal(diffTab("compare", { root, base: a, hash: bad }), null, `compare target ${JSON.stringify(bad)}`);
  assert.equal(diffTab("compare", { root, base: bad, hash: b }), null, `compare base ${JSON.stringify(bad)}`);
  assert.equal(diffTab("compareWorktree", { root, base: bad }), null, `worktree base ${JSON.stringify(bad)}`);
}
assert.equal(diffTab("compareFork", { root, hash: b }), null, "a compare needs a base");
assert.equal(diffTab("compareWorktree", { root }), null, "a worktree compare needs a base");
assert.equal(diffTab("commit", { hash: b }), null, "a tab needs a folder");
assert.equal(diffTab("blame", { root, hash: b }), null, "unknown kinds open nothing");

// ---- per-repository base keys
assert.notEqual(baseKey(null, "/r"), baseKey("devbox", "/r"), "machines differ");
assert.notEqual(baseKey(null, "/r"), baseKey(null, "/s"), "roots differ");
assert.equal(baseKey(undefined, "/r"), baseKey(null, "/r"), "no machine is this computer");

// ---- setting, moving and clearing the base without mutating the input
const k = baseKey(null, root), other = baseKey(null, "/elsewhere");
const empty = Object.freeze({});
const one = withBase(empty, k, a);
assert.deepEqual(one, { [k]: a });
assert.deepEqual(empty, {}, "input untouched");
const moved = withBase(Object.freeze({ ...one, [other]: b }), k, b);
assert.deepEqual(moved, { [k]: b, [other]: b }, "moving keeps other repositories");
const cleared = withBase(Object.freeze(moved), k, null);
assert.deepEqual(cleared, { [other]: b }, "clearing removes only this repository");
assert.deepEqual(withBase(undefined, k, a), { [k]: a }, "no stored map yet");
assert.deepEqual(withBase("junk", k, null), {}, "a non-object store reads as empty");

assert.equal(baseOf(moved, k), b);
assert.equal(baseOf(cleared, k), null);
assert.equal(baseOf({ [k]: "not-a-hash" }, k), null, "a stored value that isn't an object id is no base");
assert.equal(baseOf(undefined, k), null);

console.log("diff ok");
