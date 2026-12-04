import { SendEmail } from "@/app/actions/send-email";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { Role } from "./generated/prisma/enums";
import prisma from "./prisma";

import { admin, jwt, username } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { roles } from "./permissions";
import { env } from "@/lib/env";
import { MCP_RESOURCE, MCP_RESOURCE_SCOPES, MCP_SCOPES } from "./mcp/config";
import { createAuthMiddleware } from "better-auth/api";

export const auth = betterAuth({
  disabledPaths: ["/token"],
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  baseURL: {
    allowedHosts: [
      env.NEXT_PUBLIC_BETTER_AUTH_URL,
      "*.vercel.app", // All Vercel previews
      "localhost:*", // Local development all ports
    ],
    fallback: "http://localhost:3000",
    protocol: env.NODE_ENV === "development" ? "http" : "https",
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // Only check on sign-up
      if (ctx.path !== "/sign-up/email") {
        return;
      }

      const email = ctx.body?.email as string;
      if (!email) {
        throw new APIError("BAD_REQUEST", {
          message: "Email is required",
        });
      }

      const domain = email.split("@")[1]?.toLowerCase();

      if (!domain) {
        throw new APIError("BAD_REQUEST", {
          message: "Invalid email format",
        });
      }

      if (!["proton.me", "gmail.com"].includes(domain)) {
        throw new APIError("BAD_REQUEST", {
          message:
            "We only support ProtonMail and Gmail for sign-ups. Please use a valid email address.",
        });
      }
    }),
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    autoSignIn: true,
    passwordResetExpiresIn: 60 * 15,
    sendResetPassword: async ({ user, url }) => {
      if (env.NODE_ENV !== "production") {
        // Log full email payload for debugging in development
        console.log("[DEV PASSWORD RESET]", { to: user.email, url });
        return;
      }
      await SendEmail({
        to: user.email,
        subject: "Reset password",
        meta: {
          description: "Click this link to reset your password:",
          link: url,
        },
      });
    },
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        input: false,
        defaultValue: Role.USER,
      },
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    expiresIn: 60 * 5,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      const link = new URL(url);

      // better-auth appends `callbackURL` to the verification link when
      // signUp.email() is called with callbackURL — read it instead of hardcoding.
      const callbackURL = link.searchParams.get("callbackURL") || "/";
      link.searchParams.set("from", callbackURL); // ✅ was hardcoded as "/"

      if (env.NODE_ENV === "production") {
        await SendEmail({
          to: user.email,
          subject: "Verify your email address",
          meta: {
            description: "Please verify your email for registration.",
            link: String(link),
          },
        });
        return;
      }
      // Log full email payload for debugging in development
      console.log("[DEV EMAIL VERIFICATION]", {
        to: user.email,
        link: link.toString(),
      });
    },

    afterEmailVerification: async (user) => {
      const DIRECTOR_EMAILS: string[] = env.DIRECTOR_EMAILS.split(";");
      if (DIRECTOR_EMAILS.includes(user.email)) {
        await prisma.user.update({
          where: { id: user.id },
          data: { role: Role.DIRECTOR },
        });

        await SendEmail({
          to: user.email,
          subject: "You're now a Director!",
          meta: {
            description: `Your email is verified and you've been granted Director access.`,
          },
        });

        return;
      }
      const ADMIN_EMAILS: string[] = env.ADMIN_EMAILS.split(";");
      if (ADMIN_EMAILS.includes(user.email)) {
        await prisma.user.update({
          where: { id: user.id },
          data: { role: Role.ADMIN },
        });

        await SendEmail({
          to: user.email,
          subject: "You're now an Admin!",
          meta: {
            description: `Your email is verified and you've been granted ADMIN access.`,
          },
        });

        return;
      }
    },
  },

  plugins: [
    jwt({ disableSettingJwtHeader: true }),
    username({
      usernameValidator: (username) => {
        // Accept registration numbers: SP25-BSE-001, FA24-BCS-012, etc.
        return /^[a-zA-Z0-9_-]+$/.test(username);
      },
      displayUsernameValidator: (displayUsername) => {
        // Allow only alphanumeric characters, underscores, and hyphens
        return /^[a-zA-Z0-9_-]+$/.test(displayUsername);
      },
    }),
    admin({
      defaultRole: Role.USER,
      roles,
      adminRoles: [Role.ADMIN, Role.DIRECTOR],
    }),
    mcp({
      loginPage: "/login",
      consentPage: "/consent",
      resource: MCP_RESOURCE,
      scopes: MCP_SCOPES,
      resources: [
        {
          identifier: MCP_RESOURCE,
          name: "COMSATS Portal MCP",
          allowedScopes: MCP_RESOURCE_SCOPES,
        },
      ],
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      clientRegistrationDefaultApplicationType: "infer",
      clientRegistrationDefaultScopes: MCP_SCOPES,
      clientRegistrationAllowedScopes: MCP_SCOPES,
      clientRegistrationDefaultResources: [MCP_RESOURCE],
    }),
    cimd({
      fetchClientMetadataResource,
      metadataProfile: "mcp-2026-07-28",
      onClientCreated(event) {
        console.log("Client created", event.context);
      },
    }),
    nextCookies(),
  ],
});

export type User = typeof auth.$Infer.Session.user;
export type Session = typeof auth.$Infer.Session;
