import { prepareBackendRuntime } from "./prepare-backend-runtime.mjs";
import { preparePostgresRuntime } from "./prepare-postgres-runtime.mjs";

await preparePostgresRuntime();
await prepareBackendRuntime();
