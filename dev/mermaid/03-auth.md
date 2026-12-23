# Authentication

Sessions come from `nuxt-auth-utils`: a sealed, encrypted cookie that holds the user's id, email, name and `emailVerified`. Its `Session` row must exist for the cookie to count: `server/middleware/userSession.ts` checks it on every request, and logging out deletes it, which also ends any copy of the cookie. Sessions last 30 days. Passwords are argon2 hashes (`server/utils/password.ts`). Login and signup are rate limited in memory, per process (`server/utils/rateLimit.ts`).

Agents sign in with a token instead of a session, and only on the routes that accept one: see [17-agent-access.md](17-agent-access.md).

## Signup

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant P as /signup page
  participant S as POST /api/auth/signup
  participant RL as rateLimit (in memory)
  participant DB as Postgres

  U->>P: name, email, password
  P->>S: body
  S->>RL: signup:ip:{ip} (5 per hour)
  S->>S: zod: emailSchema, newPasswordSchema,<br/>password must not contain name or email
  alt invalid
    S-->>P: 400 with first issue
  end
  S->>RL: signup:email:{email} (3 per hour)
  S->>DB: find user by email
  S->>S: hash password (always, so timing matches)
  alt email already registered
    S-->>P: redirect /login (same as success: no account enumeration)
  else new email
    S->>DB: $transaction: create User +<br/>personal Workspace with owner membership
    Note over S,DB: If another signup took the email meanwhile,<br/>nothing is saved and the answer is the same
    S-->>P: redirect /login
  end
```

## Login

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant P as /login page
  participant L as POST /api/auth/login
  participant RL as rateLimit
  participant DB as Postgres

  U->>P: email + password
  P->>L: body
  alt browser has signed in to this account before (sealed device cookie)
    L->>RL: login:device:{id}:{email} (10 per 15 min)
  else unknown browser
    L->>RL: login:ip:{ip} (20 per 15 min)
    L->>RL: login:email-ip:{email}:{ip} (5 per 15 min)
    L->>RL: login:email:{email} (50 per 15 min)
  end
  L->>DB: find user by email
  L->>L: verifyUserPassword (hashes even when no user)
  alt no user or wrong password
    L-->>P: 401 Invalid email address or password
  else valid
    L->>RL: reset the device or email-ip key
    opt argon2 parameters changed
      L->>DB: store re-hashed password
    end
    L->>DB: create Session
    L->>L: createUserSession (sealed cookie),<br/>rememberDevice
    L-->>P: redirect /dashboard
  end
```

## How pages and routes are guarded

```mermaid
flowchart TD
  subgraph Client
    Nav["Navigate to a page"] --> HasMW{"page uses<br/>middleware: auth?"}
    HasMW -- no --> Render["Render (public pages:<br/>/, /view, /org, /docs, /login ...)"]
    HasMW -- yes --> LoggedIn{"useUserSession().loggedIn"}
    LoggedIn -- no --> ToLogin["navigateTo /login?required=1<br/>(shows why they are there)"]
    LoggedIn -- yes --> Render
  end

  subgraph Server
    Call["API call"] --> Req{"requireUserSession /<br/>protectRoute"}
    Req -- "no cookie / no user" --> U401["401 Unauthorized"]
    Req -- ok --> Perm["Permission check<br/>(see 04-permissions.md)"]
  end

  Render -. "fetches" .-> Call
```

## Logout and account deletion

```mermaid
flowchart LR
  A["Profile dropdown / dashboard header"] -->|"useLogout()"| B["Session row deleted,<br/>cookie dropped"] -->|"logged out toast"| C["/login"]
  D["Profile page: delete account"] -->|"DELETE /api/user"| E["deleteUserAccount()<br/>see 11-account-deletion.md"] --> F["clearUserSession"] --> C
```
