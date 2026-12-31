import test from "node:test";
import assert from "node:assert/strict";
import { friendlyError } from "../src/lib/friendly-error.ts";

test("validation errors show only the plain sentences", () => {
  const raw = JSON.stringify([
    { code: "custom", message: "Add a phone number or an email.", path: [] },
  ]);
  assert.equal(friendlyError(new Error(raw), "x"), "Add a phone number or an email.");
});

test("ordinary messages pass through; anything else uses the fallback", () => {
  assert.equal(friendlyError(new Error("Sign in first"), "x"), "Sign in first");
  assert.equal(friendlyError(new Error("[broken"), "Try again"), "Try again");
  assert.equal(friendlyError(new Error('[{"code":"x"}]'), "Try again"), "Try again");
  assert.equal(friendlyError(new Error(""), "Try again"), "Try again");
  assert.equal(friendlyError("nope", "Try again"), "Try again");
});
