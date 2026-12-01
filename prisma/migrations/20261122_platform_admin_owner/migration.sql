INSERT INTO "user_roles" ("user_id", "role")
SELECT "id", 'PLATFORM_ADMIN'::"Role"
FROM "users"
WHERE lower("email") = 'ebravo@outlook.cl'
ON CONFLICT ("user_id", "role") DO NOTHING;

DELETE FROM "user_roles"
WHERE "role" = 'ADMIN'::"Role"
  AND "user_id" IN (
    SELECT "id" FROM "users" WHERE lower("email") = 'ebravo@outlook.cl'
  );
