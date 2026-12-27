import { describe, expect, inject, it } from "vitest";

const baseUrl = inject("baseUrls").configured;

describe("production server", () => {
  it("returns 200 and displays 'Work in progress' on the home page", async () => {
    const response = await fetch(`${baseUrl}/`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toMatch(/work in progress/i);
  });

  it("returns 404 for an address that does not exist", async () => {
    const response = await fetch(`${baseUrl}/this-page-does-not-exist`);

    expect(response.status).toBe(404);
  });
});
