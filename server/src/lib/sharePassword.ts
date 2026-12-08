// One shared HTTP Basic login (user "team") for the whole app, used while it is
// exposed to colleagues. The browser prompts once and then sends it on every request.
import { createHash, timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";

const digest = (value: string) => createHash("sha256").update(value).digest();

export function sharePassword(password: string): RequestHandler {
  const expected = digest(`Basic ${Buffer.from(`team:${password}`).toString("base64")}`);
  return (req, res, next) => {
    if (timingSafeEqual(digest(req.headers.authorization ?? ""), expected)) return next();
    res.setHeader("WWW-Authenticate", 'Basic realm="RM Comp", charset="UTF-8"');
    res.status(401).send("Password required.");
  };
}
