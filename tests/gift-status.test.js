import test from "node:test";
import assert from "node:assert/strict";

import { fetchGiftStatus, toggleGift } from "../static/gift-status.js";

const API = "https://eoexx-syaaa-aaaab-qahzq-cai.icp0.io";

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

/**
 * Fake fetch that maps url -> response factory, and records calls.
 */
function fakeFetch(routes) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init });
    const key = Object.keys(routes).find((pattern) =>
      url.startsWith(pattern)
    );
    if (!key) throw new Error(`unexpected fetch: ${url}`);
    const value = routes[key];
    if (value instanceof Error) throw value;
    return typeof value === "function" ? value(url, init) : value;
  };
  impl.calls = calls;
  return impl;
}

test("uses the per-item endpoint when it succeeds", async () => {
  const fetchImpl = fakeFetch({
    [`${API}/gifts/coat`]: jsonResponse(200, { id: "coat", status: "bought" }),
    [`${API}/gifts`]: jsonResponse(200, []),
  });

  assert.equal(await fetchGiftStatus("coat", { fetchImpl }), "bought");
  assert.equal(fetchImpl.calls.length, 1, "should not need the list fallback");
});

test("falls back to the gift list when the per-item endpoint rejects", async () => {
  const fetchImpl = fakeFetch({
    [`${API}/gifts/dewalt-atomic-drill-driver`]: jsonResponse(503, {
      error_type: "canister_reject",
    }),
    [`${API}/gifts`]: jsonResponse(200, [
      { id: "coat", status: "bought" },
      { id: "dewalt-atomic-drill-driver", status: "unbought" },
    ]),
  });

  assert.equal(
    await fetchGiftStatus("dewalt-atomic-drill-driver", { fetchImpl }),
    "unbought"
  );
});

test("falls back to the gift list when the per-item request throws", async () => {
  const fetchImpl = fakeFetch({
    [`${API}/gifts/coat`]: new Error("network down"),
    [`${API}/gifts`]: jsonResponse(200, [{ id: "coat", status: "unbought" }]),
  });

  assert.equal(await fetchGiftStatus("coat", { fetchImpl }), "unbought");
});

test("throws when the gift is missing from both endpoints", async () => {
  const fetchImpl = fakeFetch({
    [`${API}/gifts/ghost`]: jsonResponse(503, {}),
    [`${API}/gifts`]: jsonResponse(200, [{ id: "coat", status: "bought" }]),
  });

  await assert.rejects(() => fetchGiftStatus("ghost", { fetchImpl }), /ghost/);
});

test("toggle returns the new status on success", async () => {
  const fetchImpl = fakeFetch({
    [`${API}/gifts/coat/toggle`]: jsonResponse(200, {
      id: "coat",
      status: "bought",
    }),
  });

  assert.equal(await toggleGift("coat", { fetchImpl }), "bought");
  assert.equal(fetchImpl.calls[0].init.method, "POST");
});

test("toggle throws a useful error when the route rejects", async () => {
  const fetchImpl = fakeFetch({
    [`${API}/gifts/coat/toggle`]: jsonResponse(503, {
      error_type: "canister_reject",
    }),
  });

  await assert.rejects(() => toggleGift("coat", { fetchImpl }), /toggle/i);
});
