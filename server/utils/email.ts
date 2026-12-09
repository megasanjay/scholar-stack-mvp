import { z } from "zod";

/**
 * Email address, trimmed and lowercased before validation.
 *
 * Use this for every email that is stored or looked up, so `Foo@x.com` and
 * `foo@x.com` always refer to the same account or invite.
 */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
