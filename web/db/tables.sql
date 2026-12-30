-- What the database holds: run once in a new, empty database.
-- The first four tables are the ones the sign-in library expects; the last two are CodeDNA's own.
-- Deleting a person deletes everything of theirs.

create table "user" (
  "id" text primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null,
  "image" text, -- always empty: pictures are not kept
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null default current_timestamp
);

create table "session" (
  "id" text primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null,
  "ipAddress" text, -- always empty
  "userAgent" text, -- always empty
  "userId" text not null references "user" ("id") on delete cascade
);
create index "session_userId_idx" on "session" ("userId");

create table "account" (
  "id" text primary key,
  "accountId" text not null, -- the person's number at Google or GitHub
  "providerId" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "accessToken" text, -- this and the next six are always empty
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null
);
create index "account_userId_idx" on "account" ("userId");

create table "verification" ( -- a sign-in that is under way, for a few minutes
  "id" text primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null default current_timestamp
);
create index "verification_identifier_idx" on "verification" ("identifier");

create table "template" (
  "userId" text not null references "user" ("id") on delete cascade,
  "id" text not null,
  "name" text not null,
  "files" text not null, -- [{"path", "text"}] as JSON
  "createdAt" timestamptz not null,
  primary key ("userId", "id")
);

create table "wording" ( -- how many suggestions for clearer wording an account used on its last such day; never the text
  "userId" text primary key references "user" ("id") on delete cascade,
  "day" date not null,
  "used" int not null
);
