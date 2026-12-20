import assert from "node:assert/strict";
import test from "node:test";
import { GAME_ID, parseLaunchContext, platformSession, requestDisplayTicket } from "./contract.js";

test("accepts only the game-bound display launch context", () => {
  assert.deepEqual(parseLaunchContext(`?sessionId=session_01&gameId=${GAME_ID}`), { sessionId: "session_01", gameId: GAME_ID });
  assert.equal(parseLaunchContext("?sessionId=bad/value&gameId=other"), null);
});

test("reads the platform run without exposing operator credentials", async () => {
  let endpoint = "";
  const state = await platformSession(async (input, init) => {
    endpoint = String(input);
    assert.equal(init?.credentials, "same-origin");
    return new Response(JSON.stringify({ session: { state: "finished", runId: "run-1", sessionId: "session-1", gameId: "gdk-reference", players: [] } }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  assert.deepEqual(state, { state: "finished", runId: "run-1", sessionId: "session-1", gameId: "gdk-reference", players: [] });
  assert.equal(endpoint, "/launcher-api/v1/session");
});

test("cancelling a display ticket refresh aborts the pending fetch", async () => {
  const controller = new AbortController();
  const pending = requestDisplayTicket(async (input, init) => {
    assert.equal(input, "/launcher-api/v1/session/display-ticket");
    assert.equal(init?.method, "POST");
    assert.equal(init?.credentials, "same-origin");
    assert.equal(init?.signal, controller.signal);
    return new Promise<Response>((_, reject) => {
      controller.signal.addEventListener("abort", () => reject(controller.signal.reason), { once: true });
    });
  }, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
});
