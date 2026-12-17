import test from "node:test";
import assert from "node:assert/strict";

import { fetchGiftStatus, toggleGift } from "../static/gift-status.js";

const gift = (id, bought) => ({
  id,
  status: bought ? { bought: null } : { unbought: null },
  modifiedBy: [],
});

function fakeActor({ gifts = [], updateResult = { ok: null } } = {}) {
  const state = new Map(gifts.map((g) => [g.id, g]));
  const calls = [];
  return {
    calls,
    async getGift(id) {
      calls.push({ method: "getGift", id });
      const found = state.get(id);
      return found ? [found] : [];
    },
    async updateGift(id, status) {
      calls.push({ method: "updateGift", id, status });
      if ("err" in updateResult) return updateResult;
      const found = state.get(id);
      if (!found) return { err: "Gift not found" };
      state.set(id, { ...found, status });
      return { ok: null };
    },
  };
}

test("fetchGiftStatus returns bought for a bought gift", async () => {
  const actor = fakeActor({ gifts: [gift("coat", true)] });
  assert.equal(await fetchGiftStatus("coat", { actor }), "bought");
});

test("fetchGiftStatus returns unbought for an unbought gift", async () => {
  const actor = fakeActor({ gifts: [gift("coat", false)] });
  assert.equal(await fetchGiftStatus("coat", { actor }), "unbought");
});

test("fetchGiftStatus throws when the gift is missing", async () => {
  const actor = fakeActor({ gifts: [gift("coat", true)] });
  await assert.rejects(() => fetchGiftStatus("ghost", { actor }), /ghost/);
});

test("toggleGift flips unbought to bought", async () => {
  const actor = fakeActor({ gifts: [gift("coat", false)] });
  assert.equal(await toggleGift("coat", { actor }), "bought");
  const update = actor.calls.find((c) => c.method === "updateGift");
  assert.deepEqual(update, {
    method: "updateGift",
    id: "coat",
    status: { bought: null },
  });
});

test("toggleGift flips bought to unbought", async () => {
  const actor = fakeActor({ gifts: [gift("coat", true)] });
  assert.equal(await toggleGift("coat", { actor }), "unbought");
  const update = actor.calls.find((c) => c.method === "updateGift");
  assert.deepEqual(update.status, { unbought: null });
});

test("toggleGift throws a useful error when the canister rejects", async () => {
  const actor = fakeActor({
    gifts: [gift("coat", false)],
    updateResult: { err: "nope" },
  });
  await assert.rejects(() => toggleGift("coat", { actor }), /toggle/i);
});

test("toggleGift throws when the gift is missing", async () => {
  const actor = fakeActor({ gifts: [] });
  await assert.rejects(() => toggleGift("ghost", { actor }), /ghost/);
});
