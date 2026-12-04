import { createAuthClient } from "better-auth/react";
import {
  inferAdditionalFields,
  adminClient,
  usernameClient,
} from "better-auth/client/plugins";
import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { auth } from "./auth";
import { access, roles } from "./permissions";

export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields<typeof auth>(),
    usernameClient(),
    adminClient({ ac: access, roles }),
    oauthProviderClient(),
  ],
  baseURL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL,
});

export const {
  signIn,
  signUp,
  useSession,
  sendVerificationEmail,
  requestPasswordReset,
} = authClient;

export type ErrorCode = keyof typeof authClient.$ERROR_CODES;
