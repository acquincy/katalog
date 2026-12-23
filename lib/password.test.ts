import { expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./server/password";

it("accepts only the right password, and salts every hash", async () => {
  const [a, b] = await Promise.all([hashPassword("correct horse battery"), hashPassword("correct horse battery")]);
  expect(a).not.toBe(b);
  expect(await verifyPassword("correct horse battery", a)).toBe(true);
  expect(await verifyPassword("correct horse batterY", a)).toBe(false);
  expect(await verifyPassword("", a)).toBe(false);
});

it("refuses a stored value it cannot read", async () => {
  for (const stored of ["", "scrypt", "scrypt:x:", "scrypt:AAAA:AAAA", "plain-password"]) {
    expect(await verifyPassword("plain-password", stored)).toBe(false);
  }
});
