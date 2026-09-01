import fs from "node:fs/promises";
import path from "node:path";
import { decryptBackup, encryptBackup } from "./secrets.mjs";
import { findAvailablePort, runProcess } from "./process.mjs";

function quotePostgresOption(value) {
  return String(value).replaceAll("'", "''");
}

export class PortablePostgres {
  constructor({ postgresHome, userDataPath, secrets, notify }) {
    this.home = postgresHome;
    this.bin = path.join(postgresHome, "bin");
    this.dataDir = path.join(userDataPath, "data", "postgres");
    this.logsDir = path.join(userDataPath, "logs");
    this.tempDir = path.join(userDataPath, "temp");
    this.backupsDir = path.join(userDataPath, "backups");
    this.password = secrets.databasePassword;
    this.backupKey = secrets.backupKey;
    this.user = "onconexo_app";
    this.database = "onconexo_local";
    this.port = null;
    this.startedByApp = false;
    this.notify = notify;
  }

  executable(name) {
    return path.join(this.bin, `${name}.exe`);
  }

  environment() {
    return { ...process.env, PGPASSWORD: this.password, PGCLIENTENCODING: "UTF8" };
  }

  async initialize() {
    await Promise.all([
      fs.mkdir(path.dirname(this.dataDir), { recursive: true }),
      fs.mkdir(this.logsDir, { recursive: true }),
      fs.mkdir(this.tempDir, { recursive: true }),
      fs.mkdir(this.backupsDir, { recursive: true })
    ]);
    await fs.access(this.executable("postgres")).catch(() => {
      throw new Error("Os binários PostgreSQL portáteis não foram encontrados no aplicativo.");
    });

    const versionFile = path.join(this.dataDir, "PG_VERSION");
    try {
      await fs.access(versionFile);
      return;
    } catch {
      this.notify("database", "Configurando o banco local pela primeira vez...");
    }

    await fs.mkdir(this.dataDir, { recursive: true });
    const passwordFile = path.join(this.tempDir, `pg-password-${process.pid}.txt`);
    await fs.writeFile(passwordFile, this.password, { encoding: "utf8", mode: 0o600 });
    try {
      await runProcess(this.executable("initdb"), [
        "-D", this.dataDir,
        "-U", this.user,
        "--pwfile", passwordFile,
        "--auth-host=scram-sha-256",
        "--auth-local=trust",
        "--encoding=UTF8",
        "--locale=C"
      ], { timeoutMs: 180_000, label: "Inicialização do banco local", env: this.environment() });
      await fs.appendFile(path.join(this.dataDir, "postgresql.conf"), [
        "",
        "listen_addresses = '127.0.0.1'",
        "max_connections = 40",
        "shared_buffers = '128MB'",
        "password_encryption = 'scram-sha-256'",
        "log_min_messages = warning",
        "log_connections = off",
        "log_disconnections = off",
        ""
      ].join("\n"));
    } finally {
      await fs.rm(passwordFile, { force: true });
    }
  }

  async start() {
    await this.initialize();
    try {
      const status = await runProcess(this.executable("pg_ctl"), ["status", "-D", this.dataDir], {
        timeoutMs: 10_000,
        label: "Verificação do PostgreSQL",
        env: this.environment()
      });
      if (status.stdout || status.stderr) {
        const pidLines = (await fs.readFile(path.join(this.dataDir, "postmaster.pid"), "utf8")).split(/\r?\n/);
        this.port = Number(pidLines[3]);
        if (!Number.isInteger(this.port) || this.port <= 0) throw new Error("Porta do banco local inválida.");
        this.startedByApp = true;
        await this.ensureDatabase();
        return this.connectionUrl;
      }
    } catch {
      // Não há instância ativa para este diretório; iniciar abaixo.
    }
    this.port = await findAvailablePort(55432, 30);
    const logPath = path.join(this.logsDir, "postgres.log");
    const options = `-h 127.0.0.1 -p ${this.port}`;
    this.notify("database", "Iniciando PostgreSQL local protegido...");
    await runProcess(this.executable("pg_ctl"), [
      "start", "-w", "-t", "45", "-D", this.dataDir, "-l", logPath, "-o", options
    ], { timeoutMs: 60_000, label: "Inicialização do PostgreSQL", env: this.environment() });
    this.startedByApp = true;
    await this.ensureDatabase();
    return this.connectionUrl;
  }

  async ensureDatabase() {
    const args = ["-h", "127.0.0.1", "-p", String(this.port), "-U", this.user, "-d", "postgres", "-tAc", `SELECT 1 FROM pg_database WHERE datname='${quotePostgresOption(this.database)}'`];
    const result = await runProcess(this.executable("psql"), args, { label: "Verificação do banco local", env: this.environment() });
    if (result.stdout.trim() === "1") return;
    await runProcess(this.executable("createdb"), ["-h", "127.0.0.1", "-p", String(this.port), "-U", this.user, this.database], {
      label: "Criação do banco local",
      env: this.environment()
    });
  }

  get connectionUrl() {
    if (!this.port) throw new Error("PostgreSQL ainda não foi iniciado.");
    return `postgresql://${encodeURIComponent(this.user)}:${encodeURIComponent(this.password)}@127.0.0.1:${this.port}/${this.database}`;
  }

  async stop() {
    if (!this.startedByApp) return;
    await runProcess(this.executable("pg_ctl"), ["stop", "-w", "-t", "30", "-D", this.dataDir, "-m", "fast"], {
      timeoutMs: 45_000,
      label: "Encerramento do PostgreSQL",
      env: this.environment()
    }).catch(() => {});
    this.startedByApp = false;
  }

  async createBackup(destination) {
    const tempDump = path.join(this.tempDir, `backup-${Date.now()}.dump`);
    await runProcess(this.executable("pg_dump"), [
      "-h", "127.0.0.1", "-p", String(this.port), "-U", this.user,
      "-d", this.database, "--format=custom", "--compress=9", "--no-owner", "--no-privileges",
      "--schema=gemeo_app", "--file", tempDump
    ], { timeoutMs: 180_000, label: "Criação do backup", env: this.environment() });
    try {
      const dump = await fs.readFile(tempDump);
      await fs.writeFile(destination, encryptBackup(dump, this.backupKey));
      return destination;
    } finally {
      await fs.rm(tempDump, { force: true });
    }
  }

  async restoreBackup(source) {
    const tempDump = path.join(this.tempDir, `restore-${Date.now()}.dump`);
    const encrypted = await fs.readFile(source);
    await fs.writeFile(tempDump, decryptBackup(encrypted, this.backupKey));
    try {
      const moveExtension = `DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_extension extension JOIN pg_namespace namespace ON namespace.oid = extension.extnamespace WHERE extension.extname = 'pgcrypto' AND namespace.nspname <> 'public') THEN ALTER EXTENSION pgcrypto SET SCHEMA public; END IF; END $$;`;
      await runProcess(this.executable("psql"), [
        "-h", "127.0.0.1", "-p", String(this.port), "-U", this.user,
        "-d", this.database, "-v", "ON_ERROR_STOP=1", "-c", moveExtension
      ], { timeoutMs: 30_000, label: "Preparação da restauração", env: this.environment() });
      await runProcess(this.executable("pg_restore"), [
        "-h", "127.0.0.1", "-p", String(this.port), "-U", this.user,
        "-d", this.database, "--clean", "--if-exists", "--no-owner", "--no-privileges", tempDump
      ], { timeoutMs: 300_000, label: "Restauração do backup", env: this.environment() });
    } finally {
      await fs.rm(tempDump, { force: true });
    }
  }

  async createAutomaticBackup() {
    const date = new Date().toISOString().slice(0, 10);
    const destination = path.join(this.backupsDir, `OncoNexo-${date}.oncobackup`);
    try {
      await fs.access(destination);
      return destination;
    } catch {
      await this.createBackup(destination);
    }
    const files = (await fs.readdir(this.backupsDir, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".oncobackup"))
      .sort((a, b) => b.name.localeCompare(a.name));
    await Promise.all(files.slice(14).map((entry) => fs.rm(path.join(this.backupsDir, entry.name), { force: true })));
    return destination;
  }
}
