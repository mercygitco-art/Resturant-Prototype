import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Client } = pg;
const frontendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repositoryRoot = resolve(frontendDirectory, "..");
const apiProject = resolve(
  repositoryRoot,
  "Resturant Backend",
  "Sorrel.Api",
  "Sorrel.Api.csproj",
);
const apiUrl = "http://127.0.0.1:5081";
const testConnectionString = process.env.SORREL_TEST_CONNECTION_STRING;

if (!testConnectionString) {
  throw new Error(
    "Set SORREL_TEST_CONNECTION_STRING to a PostgreSQL connection with permission to create and drop schemas.",
  );
}

function parseConnectionString(value) {
  const entries = new Map();
  let index = 0;

  while (index < value.length) {
    while (value[index] === ";" || /\s/.test(value[index] ?? "")) index++;
    if (index >= value.length) break;

    const keyStart = index;
    while (index < value.length && value[index] !== "=") index++;
    if (index === value.length) {
      throw new Error("Invalid PostgreSQL connection string: missing '='.");
    }
    const key = value.slice(keyStart, index).trim().toLowerCase();
    index++;

    let entryValue = "";
    if (value[index] === "'" || value[index] === '"') {
      const quote = value[index++];
      while (index < value.length) {
        if (value[index] === quote) {
          if (value[index + 1] === quote) {
            entryValue += quote;
            index += 2;
            continue;
          }
          index++;
          break;
        }
        entryValue += value[index++];
      }
      while (index < value.length && value[index] !== ";") index++;
    } else {
      const valueStart = index;
      while (index < value.length && value[index] !== ";") index++;
      entryValue = value.slice(valueStart, index).trim();
    }

    entries.set(key, entryValue);
  }

  const get = (...names) => {
    for (const name of names) {
      if (entries.has(name)) return entries.get(name);
    }
    return undefined;
  };

  const host = get("host", "server", "address", "addr", "network address");
  const database = get("database", "initial catalog");
  const user = get("username", "user id", "userid", "user");
  if (!host || !database || !user) {
    throw new Error(
      "The PostgreSQL test connection string must specify Host, Database, and Username.",
    );
  }

  const sslMode = get("ssl mode", "sslmode")?.toLowerCase();
  return {
    client: {
      host: host.split(",")[0],
      port: Number(get("port") ?? 5432),
      database,
      user,
      password: get("password", "pwd"),
      ...(sslMode && !["disable", "prefer"].includes(sslMode)
        ? { ssl: { rejectUnauthorized: sslMode !== "require" } }
        : {}),
    },
  };
}

function run(command, args, options = {}) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      windowsHide: true,
      ...options,
    });
    child.once("error", rejectRun);
    child.once("exit", (code, signal) => {
      if (code === 0) resolveRun();
      else rejectRun(new Error(`${command} exited with ${signal ?? code}.`));
    });
  });
}

function start(command, args, options = {}) {
  return spawn(command, args, {
    stdio: "inherit",
    windowsHide: true,
    ...options,
  });
}

async function waitForApi(server) {
  const deadline = Date.now() + 60_000;
  let lastError;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Test API exited with code ${server.exitCode}.`);
    }
    try {
      const response = await fetch(`${apiUrl}/health/ready`);
      if (response.ok) return;
      lastError = new Error(`Test API readiness returned ${response.status}.`);
    } catch (error) {
      lastError = error;
    }
    await delay(500);
  }
  throw new Error("Timed out waiting for the PostgreSQL-backed test API.", {
    cause: lastError,
  });
}

const { client: pgConfig } = parseConnectionString(testConnectionString);
const schema = `sorrel_e2e_${randomBytes(12).toString("hex")}`;
const databaseClient = new Client(pgConfig);
let apiProcess;
let failure;

try {
  try {
    await databaseClient.connect();
    await databaseClient.query(`CREATE SCHEMA "${schema}"`);
  } finally {
    await databaseClient.end().catch(() => {});
  }

  await run("dotnet", ["build", apiProject, "--configuration", "Release"], {
    cwd: repositoryRoot,
  });

  const apiEnvironment = {
    ...process.env,
    ASPNETCORE_ENVIRONMENT: "Production",
    ASPNETCORE_URLS: apiUrl,
    ConnectionStrings__RestaurantDatabase: `${testConnectionString};Search Path=${schema}`,
    Database__ApplyMigrationsOnStartup: "true",
    Jwt__SigningKey: "e2e-test-signing-key-that-is-at-least-32-bytes-long",
    Jwt__Issuer: "Sorrel.Api",
    Jwt__Audience: "Sorrel.Admin",
    Staff__BootstrapAdminUsername: "e2e-admin",
    Staff__BootstrapAdminPassword: "e2e-test-password-that-is-long",
    Restaurant__TimeZone: "UTC",
    Cors__AllowedOrigins__0: "http://127.0.0.1:4178",
    RateLimiting__AdminLogin__PermitLimit: "100",
  };

  apiProcess = start(
    "dotnet",
    [
      "run",
      "--no-launch-profile",
      "--no-build",
      "--configuration",
      "Release",
      "--project",
      apiProject,
    ],
    { cwd: repositoryRoot, env: apiEnvironment },
  );
  await waitForApi(apiProcess);

  await run(
    process.execPath,
    [resolve(frontendDirectory, "node_modules", "@playwright", "test", "cli.js"), "test"],
    { cwd: frontendDirectory },
  );
} catch (error) {
  failure = error;
} finally {
  if (apiProcess && apiProcess.exitCode === null) {
    apiProcess.kill();
    await new Promise((resolveExit) => apiProcess.once("exit", resolveExit));
  }

  const cleanupClient = new Client(pgConfig);
  try {
    await cleanupClient.connect();
    await cleanupClient.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  } catch (error) {
    failure ??= new Error(`Could not remove test schema ${schema}.`, { cause: error });
  } finally {
    await cleanupClient.end().catch(() => {});
  }
}

if (failure) throw failure;
