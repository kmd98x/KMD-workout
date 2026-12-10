import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";

/**
 * Nieuwe accounts alleen met de toegangscode van de eigenaar. De code staat
 * niet in de code (de repository is openbaar) maar in de Convex-omgevings-
 * variabele `SIGNUP_CODE` van de deployment. Staat die niet ingesteld, dan
 * kan niemand een account aanmaken. Inloggen met een bestaand account werkt
 * zoals altijd.
 */
const PasswordMetToegangscode = Password({
  profile(params) {
    if (params.flow === "signUp") {
      const expected = process.env.SIGNUP_CODE?.trim();
      const given = typeof params.signupCode === "string" ? params.signupCode.trim() : "";
      if (!expected || given !== expected) {
        throw new Error("Onjuiste toegangscode");
      }
    }
    return { email: params.email as string };
  },
});

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [PasswordMetToegangscode],
});
