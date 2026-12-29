import { describe, expect, it } from "vitest";
import {
  createRequestId,
  errorResponse,
  okResponse,
} from "@/server/http/response";

describe("http response helpers", () => {
  it("createRequestId returns a non-empty UUID string", () => {
    const id = createRequestId();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
  });

  it("okResponse returns data and meta.requestId with status 200 by default", async () => {
    const res = okResponse({ status: "ok" }, "req-123");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      data: { status: "ok" },
      meta: { requestId: "req-123" },
    });
  });

  it("okResponse supports custom HTTP status and auto-generated requestId", async () => {
    const res = okResponse({ id: "item-1" }, undefined, 201);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.data).toEqual({ id: "item-1" });
    expect(typeof body.meta.requestId).toBe("string");
    expect(body.meta.requestId.length).toBeGreaterThan(0);
  });

  it("errorResponse returns standardized error shape with requested status", async () => {
    const res = errorResponse(
      "VALIDATION_ERROR",
      "Invalid input",
      400,
      "req-456",
      [{ field: "title", issue: "required" }]
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid input",
        details: [{ field: "title", issue: "required" }],
        requestId: "req-456",
      },
    });
  });

  it("errorResponse strips stack properties and never leaks Error stacks in details", async () => {
    const err = new Error("Database connection failed");
    const res = errorResponse(
      "INTERNAL_ERROR",
      "Unexpected server error",
      500,
      "req-789",
      [err, { reason: "failed", stack: "Error: secret\n at line 1" }]
    );
    expect(res.status).toBe(500);
    const body = await res.json();
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("stack");
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.requestId).toBe("req-789");
  });
});
