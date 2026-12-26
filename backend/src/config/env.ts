const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !URL.canParse(databaseUrl) || !/^postgres(ql)?:\/\//.test(databaseUrl)) {
  throw new Error("Set DATABASE_URL to a PostgreSQL connection URL.");
}

export const env = { port, databaseUrl };
