// Unit tests for pure keyboard navigation and in-graph find helpers (nav.js).
// Run: node tests/nav.test.mjs
import assert from "node:assert/strict";
import { labelsOf, UNCOMMITTED } from "../mods/git-graph/git.js";
import { matchCommits, stepMatch, matchOrdinal, resolveCursor, moveIndex, halfPageStep } from "../mods/git-graph/nav.js";

const mkCommit = (hash, subject, { author = "Alireza", refs = [], uncommitted = false } = {}) => ({
  hash,
  parents: [],
  author,
  email: "a@example.com",
  time: 1700000000,
  refs,
  subject,
  head: refs.some((r) => r.head || r.kind === "detached"),
  uncommitted,
});

const commits = [
  mkCommit(UNCOMMITTED, "Uncommitted changes (2)", { author: "", uncommitted: true }),
  mkCommit("a1b2c3d4e5f60000000000000000000000000001", "feat: add keyboard navigation", {
    author: "Alireza",
    refs: [
      { kind: "branch", name: "main", head: true },
      { kind: "remote", name: "origin/main" },
      { kind: "tag", name: "v0.4.0-keyboard-release" },
    ],
  }),
  mkCommit("deadbeef12340000000000000000000000000002", "fix: narrow panel clipping", {
    author: "Alireza",
    refs: [
      { kind: "branch", name: "feature/very-long-branch-name-past-truncation-limit", head: false },
      { kind: "remote", name: "upstream/secret-remote-only" },
    ],
  }),
  mkCommit("9988776655440000000000000000000000000003", "chore: initial import", {
    author: "Alireza",
    refs: [{ kind: "tag", name: "v0.1.0" }],
  }),
];

const labelsWithRemotes = new Map(commits.map((c) => [c.hash, labelsOf(c, true)]));
const labelsNoRemotes = new Map(commits.map((c) => [c.hash, labelsOf(c, false)]));

// ---- matchCommits: subject, hash, branches, tags, author exclusion, remote toggle
assert.deepEqual(matchCommits(commits, labelsWithRemotes, ""), []);
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "   "), []);
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "KEYBOARD"), [1], "case-insensitive subject & tag match");
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "deadbeef"), [2], "commit hash prefix match");
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "5544"), [3], "commit hash substring match");
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "*"), [], "synthetic uncommitted '*' hash is not matched");
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "uncommitted"), [0], "uncommitted row matches by subject");
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "truncation-limit"), [2], "matches full untruncated branch name");
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "v0.1.0"), [3], "matches tag name");
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "secret-remote-only"), [2], "matches visible remote branch when Remotes is on");
assert.deepEqual(matchCommits(commits, labelsNoRemotes, "secret-remote-only"), [], "ignores hidden remote branch when Remotes is off");
assert.deepEqual(matchCommits(commits, labelsNoRemotes, "origin/main"), [], "ignores paired remote part when Remotes is off");
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "origin/main"), [1], "matches paired remote part when Remotes is on");
assert.deepEqual(matchCommits(commits, labelsWithRemotes, "alireza"), [], "does not match author-only text");

// ---- stepMatch & matchOrdinal
const m = [1, 4, 9];
assert.equal(stepMatch([], 0, 1), -1);
assert.equal(stepMatch(m, 0, 0), 1, "live typing picks first match at/after cursor");
assert.equal(stepMatch(m, 4, 0), 4, "live typing stays on cursor when it matches");
assert.equal(stepMatch(m, 10, 0), 1, "live typing wraps when cursor is past last match");
assert.equal(stepMatch(m, 1, 1), 4, "next moves forward");
assert.equal(stepMatch(m, 9, 1), 1, "next wraps to first");
assert.equal(stepMatch(m, 3, 1), 4, "next from non-match jumps to next greater");
assert.equal(stepMatch(m, 4, -1), 1, "prev moves backward");
assert.equal(stepMatch(m, 1, -1), 9, "prev wraps to last");
assert.equal(stepMatch(m, 7, -1), 4, "prev from non-match jumps to previous lesser");
assert.equal(matchOrdinal(m, 4), 2);
assert.equal(matchOrdinal(m, 3), 0);
assert.equal(matchOrdinal([], 0), 0);

// ---- resolveCursor
assert.deepEqual(resolveCursor([], false, null, 0), { key: null, index: -1 });
assert.deepEqual(resolveCursor(commits, true, null, 0), { key: UNCOMMITTED, index: 0 }, "initial cursor starts at row 0");
assert.deepEqual(resolveCursor(commits, true, commits[2].hash, 0), { key: commits[2].hash, index: 2 }, "preserves cursor across refresh");
const shifted = commits.slice(1); // uncommitted row disappeared
assert.deepEqual(resolveCursor(shifted, true, commits[2].hash, 2), { key: commits[2].hash, index: 1 }, "tracks moved commit after uncommitted disappears");
assert.deepEqual(resolveCursor(shifted, true, UNCOMMITTED, 0), { key: shifted[0].hash, index: 0 }, "falls back to nearest row when uncommitted disappears");
assert.deepEqual(resolveCursor(shifted, false, "gone-hash", 99), { key: shifted[shifted.length - 1].hash, index: shifted.length - 1 }, "clamps to last commit when prevIndex past end");
assert.deepEqual(resolveCursor(commits, true, "more", 3), { key: "more", index: 4 }, "preserves load-more row when hasMore is true");
assert.deepEqual(resolveCursor(commits, false, "more", 4), { key: commits[3].hash, index: 3 }, "clamps from load-more to last commit once exhausted");

// ---- moveIndex & halfPageStep
assert.equal(moveIndex(0, -1, 1), -1);
assert.equal(moveIndex(5, -1, 1), 0);
assert.equal(moveIndex(5, -1, -1), 4);
assert.equal(moveIndex(5, 0, -1), 0);
assert.equal(moveIndex(5, 4, 1), 4);
assert.equal(moveIndex(5, 1, 2), 3);
assert.equal(halfPageStep(240, 24), 5);
assert.equal(halfPageStep(40, 24), 1);
assert.equal(halfPageStep(0, 24), 10);

console.log("nav ok");
