// auth.d.ts
declare module "#auth-utils" {
  interface User {
    id: string;

    givenName: string;
    familyName: string;
    emailAddress: string;

    emailVerified: boolean;
  }

  interface SecureSessionData {
    // The Session row this cookie belongs to. Never sent to the browser
    sessionId: string;
  }
}

export {};
