// Talk to the gift-list canister over its Candid interface.
//
// The canister's HTTP routes are broken: GET /gifts serves a stale cache and
// POST /gifts/{id}/toggle rejects with 503. The Candid methods (getGift,
// updateGift) work, so the browser uses @dfinity/agent instead.

export const GIFTS_CANISTER_ID = "eoexx-syaaa-aaaab-qahzq-cai";

const AGENT_URL = "https://esm.sh/@dfinity/agent@2.4.1";

const idlFactory = ({ IDL }) => {
  const Status = IDL.Variant({ bought: IDL.Null, unbought: IDL.Null });
  const Gift = IDL.Record({
    id: IDL.Text,
    status: Status,
    modifiedBy: IDL.Opt(IDL.Principal),
  });
  const Result = IDL.Variant({ ok: IDL.Null, err: IDL.Text });
  return IDL.Service({
    getGift: IDL.Func([IDL.Text], [IDL.Opt(Gift)], ["query"]),
    updateGift: IDL.Func([IDL.Text, Status], [Result], []),
  });
};

let actorPromise;

function getActor() {
  actorPromise ??= import(AGENT_URL).then(({ HttpAgent, Actor }) => {
    const agent = new HttpAgent({ host: "https://icp0.io" });
    return Actor.createActor(idlFactory, {
      agent,
      canisterId: GIFTS_CANISTER_ID,
    });
  });
  return actorPromise;
}

const toLabel = (status) => ("bought" in status ? "bought" : "unbought");

async function readGift(actor, id) {
  const [gift] = (await actor.getGift(id)) ?? [];
  if (!gift) {
    throw new Error(`Gift "${id}" not found in gift list`);
  }
  return gift;
}

/**
 * Look up one gift's status.
 *
 * @param {string} id gift id, must match the `id` attribute in content/gift-list.md
 * @param {{ actor?: object }} [options]
 * @returns {Promise<"bought" | "unbought">}
 */
export async function fetchGiftStatus(id, { actor } = {}) {
  const gift = await readGift(actor ?? (await getActor()), id);
  return toLabel(gift.status);
}

/**
 * Toggle a gift's reserved status.
 *
 * @param {string} id
 * @param {{ actor?: object }} [options]
 * @returns {Promise<"bought" | "unbought">}
 */
export async function toggleGift(id, { actor } = {}) {
  const canister = actor ?? (await getActor());
  const gift = await readGift(canister, id);
  const next = "bought" in gift.status ? { unbought: null } : { bought: null };
  const result = await canister.updateGift(id, next);
  if ("err" in result) {
    throw new Error(`Could not toggle gift "${id}": ${result.err}`);
  }
  return toLabel(next);
}
