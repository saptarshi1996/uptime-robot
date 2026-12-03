import { createHash, randomBytes } from "node:crypto";

export const createToken = () => randomBytes(32).toString("base64url");

// Only hashes are stored, so a leaked database holds no usable tokens.
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
