// Shared helpers for talking to the gift-list canister's HTTP interface.
//
// The canister exposes two routes that matter here:
//   GET  /gifts        -> [{ id, status }]  (always served)
//   GET  /gifts/{id}   -> { id, status }    (can reject with 503)
//   POST /gifts/{id}/toggle -> { id, status }
//
// The per-id route has been observed returning HTTP 503 canister_reject while
// the list route kept working, so status lookups fall back to the list.

export const GIFTS_API = "https://eoexx-syaaa-aaaab-qahzq-cai.icp0.io";

/**
 * Look up one gift's status, preferring the single-item endpoint.
 *
 * @param {string} id gift id, must match the `id` attribute in content/gift-list.md
 * @param {{ fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<"bought" | "unbought">}
 */
export async function fetchGiftStatus(id, { fetchImpl = fetch } = {}) {
  try {
    const response = await fetchImpl(`${GIFTS_API}/gifts/${id}`);
    if (response.ok) {
      const { status } = await response.json();
      if (status) return status;
    }
  } catch {
    // fall through to the list endpoint
  }

  const response = await fetchImpl(`${GIFTS_API}/gifts`);
  if (!response.ok) {
    throw new Error(`Gift list unavailable (HTTP ${response.status})`);
  }

  const gifts = await response.json();
  const gift = Array.isArray(gifts)
    ? gifts.find((candidate) => candidate?.id === id)
    : undefined;
  if (!gift?.status) {
    throw new Error(`Gift "${id}" not found in gift list`);
  }

  return gift.status;
}

/**
 * Toggle a gift's reserved status.
 *
 * @param {string} id
 * @param {{ fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<"bought" | "unbought">}
 */
export async function toggleGift(id, { fetchImpl = fetch } = {}) {
  const response = await fetchImpl(`${GIFTS_API}/gifts/${id}/toggle`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Could not toggle gift "${id}" (HTTP ${response.status})`);
  }

  const { status } = await response.json();
  return status;
}
