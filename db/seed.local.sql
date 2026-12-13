-- Local development only: `npm run db:seed:local`. Never run this with --remote.
-- Provisions the sample teacher used by the fixture data (DEMO.teacherEmail in src/lib/fixtures.ts) so the
-- teacher sign-in works against local D1. Families need no seed: their account is created on first sign-in.
INSERT INTO "user" ("id", "name", "email", "emailVerified", "image", "createdAt", "updatedAt", "role")
VALUES (
  lower(hex(randomblob(16))),
  'Ustadha Huda',
  'teacher@alrawda.example',
  1,
  NULL,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  'teacher'
)
ON CONFLICT ("email") DO UPDATE SET "role" = 'teacher', "updatedAt" = excluded."updatedAt";
