import { describe, expect, it } from "vitest";
import {
  TASK_STATES,
  TASK_TRANSITIONS,
  canTransition,
  isParkedState,
  isTerminalState,
  transition,
} from "@/lib/state-machine";

describe("state machine", () => {
  it("contains the validated 23 states and 91 transitions", () => {
    expect(TASK_STATES).toHaveLength(23);
    expect(TASK_TRANSITIONS).toHaveLength(91);
  });

  it("allows the happy path to approval", () => {
    expect(transition("RECEIVED", "validation_passed").next).toBe("QUEUED");
    expect(transition("QUEUED", "worker_claimed").next).toBe("PLANNING");
    expect(transition("VERIFYING", "verification_passed", "AWAITING_APPROVAL").next).toBe(
      "AWAITING_APPROVAL",
    );
    expect(transition("AWAITING_APPROVAL", "approved").next).toBe("APPROVED");
  });

  it("fails closed on invalid or ambiguous transitions", () => {
    expect(canTransition("RECEIVED", "approved")).toBe(false);
    expect(() => transition("RECEIVED", "approved")).toThrow(/Invalid task transition/);
    expect(() => transition("PLANNING", "stage_error")).toThrow(/Invalid task transition/);
    expect(transition("PLANNING", "stage_error", "DLQ").next).toBe("DLQ");
  });

  it("classifies terminal and parked states", () => {
    expect(isTerminalState("COMPLETED")).toBe(true);
    expect(isTerminalState("DLQ")).toBe(false);
    expect(isParkedState("AWAITING_APPROVAL")).toBe(true);
    expect(isParkedState("EXECUTING")).toBe(false);
  });
});
