import { getAuthUserId, modifyAccountCredentials } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, query } from "./_generated/server";

/** The e-mail you log in with (for the account sheet, and so a password
 * manager saves the new password under the right name). */
export const myEmail = query({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const account = await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) => q.eq("userId", userId).eq("provider", "password"))
      .first();
    return account?.providerAccountId ?? null;
  },
});

/**
 * Set a new password while logged in, for when you've forgotten the old
 * one but are still logged in somewhere (e.g. the app on your phone). Only
 * your own account; the old password isn't asked because the point is that
 * it's forgotten. Other devices stay logged in.
 */
export const changePassword = action({
  args: { newPassword: v.string() },
  returns: v.null(),
  handler: async (ctx, { newPassword }): Promise<null> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Niet ingelogd");
    // Same rule as the login form (Convex Auth's Password provider).
    if (newPassword.length < 8) throw new Error("Minstens 8 tekens");
    const email: string | null = await ctx.runQuery(internal.photos.passwordAccountId, { userId });
    if (!email) throw new Error("Geen wachtwoord-account");
    await modifyAccountCredentials(ctx, {
      provider: "password",
      account: { id: email, secret: newPassword },
    });
    return null;
  },
});
