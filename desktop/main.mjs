import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } from "electron";
import { loadOrCreateSecrets } from "./lib/secrets.mjs";
import { LocalServiceManager } from "./lib/serviceManager.mjs";
import { RemoteServiceManager } from "./lib/remoteServiceManager.mjs";
import { exportCloudMigration } from "./lib/cloudMigration.mjs";
import { loadAiSettings, saveAiSettings } from "./lib/aiSettings.mjs";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, "..");
const isSelfTest = process.argv.includes("--self-test");
const selfTestDataArg = process.argv.find((value) => value.startsWith("--self-test-data="))?.split("=").slice(1).join("=");
const selfTestOutputArg = process.argv.find((value) => value.startsWith("--self-test-output="))?.split("=").slice(1).join("=");
const cloudMigrationOutputArg = process.argv.find((value) => value.startsWith("--export-cloud-migration="))?.split("=").slice(1).join("=");
if (selfTestDataArg) app.setPath("userData", path.resolve(selfTestDataArg));
if (cloudMigrationOutputArg && process.env.APPDATA) app.setPath("userData", path.join(process.env.APPDATA, "OncoNexo"));
let mainWindow = null;
let manager = null;
let quitting = false;
let startupPromise = null;
let onboardingResolver = null;

app.setName("OncoNexo");
if (!cloudMigrationOutputArg && !app.requestSingleInstanceLock()) app.quit();

function resolvePaths() {
  const packaged = app.isPackaged;
  return {
    userData: app.getPath("userData"),
    backendDir: packaged ? path.join(process.resourcesPath, "backend") : path.join(projectRoot, "backend"),
    frontendDir: packaged ? path.join(process.resourcesPath, "frontend") : path.join(projectRoot, "dist"),
    postgresHome: packaged
      ? path.join(process.resourcesPath, "postgres")
      : path.join(projectRoot, "vendor-runtime", "pgsql")
  };
}

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

function assertLoadingSender(event) {
  const currentUrl = mainWindow?.webContents.getURL() || "";
  const expectedUrl = pathToFileURL(path.join(currentDir, "loading.html")).href;
  if (event.sender !== mainWindow?.webContents
    || event.senderFrame !== mainWindow.webContents.mainFrame
    || currentUrl !== expectedUrl) {
    throw new Error("Origem não autorizada para concluir a configuração inicial.");
  }
}

function waitForInitialAiSetup() {
  if (onboardingResolver) throw new Error("A configuração inicial já está em andamento.");
  const status = manager.getStatus();
  return new Promise((resolve) => {
    onboardingResolver = resolve;
    send("desktop:ai-setup-required", {
      configured: status.aiConfigured,
      enabled: status.aiEnabled,
      model: status.model
    });
  });
}

function finishInitialAiSetup(mode) {
  if (!onboardingResolver) return;
  const resolve = onboardingResolver;
  onboardingResolver = null;
  setTimeout(() => resolve(mode), 250);
}

async function loadConfig() {
  const configName = process.env.ONCONEXO_DESKTOP_CONFIG || "desktop.config.json";
  return JSON.parse(await fs.readFile(path.join(currentDir, configName), "utf8"));
}

async function createManager() {
  const paths = resolvePaths();
  const config = await loadConfig();
  const notify = (type, payload) => {
    if (type === "status") send("desktop:status", payload);
    else if (type === "ai-progress") send("desktop:ai-progress", payload);
    else send("desktop:progress", { type, payload });
  };
  if (config.backend?.mode === "remote") {
    return new RemoteServiceManager({ config, notify });
  }
  const [secrets, aiSettings] = await Promise.all([loadOrCreateSecrets(paths.userData), loadAiSettings(paths.userData)]);
  return new LocalServiceManager({
    paths,
    config,
    secrets,
    aiSettings,
    notify,
    allowAiBypass: isSelfTest
  });
}

function configureWindowSecurity(window, allowedOrigin) {
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.session.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  window.webContents.on("will-navigate", (event, target) => {
    try {
      if (new URL(target).origin === allowedOrigin) return;
    } catch {
      // Bloquear destinos inválidos.
    }
    event.preventDefault();
  });
}

async function createWindow({ showLoading = true } = {}) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    show: false,
    backgroundColor: "#f4f6f8",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(currentDir, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
  if (showLoading) {
    await mainWindow.loadFile(path.join(currentDir, "loading.html"));
    mainWindow.show();
  }
}

async function loadApplicationWindow(url) {
  configureWindowSecurity(mainWindow, url);
  await mainWindow.loadURL(`${url}/login${manager.getStatus().remote ? "" : `?api=${encodeURIComponent(url)}`}`);
  if (!mainWindow.isVisible()) mainWindow.show();
}

async function revealStartupError(error) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const loadingUrl = pathToFileURL(path.join(currentDir, "loading.html")).href;
  if (mainWindow.webContents.getURL() !== loadingUrl) {
    await mainWindow.loadFile(path.join(currentDir, "loading.html"));
  }
  send("desktop:startup-error", `Não foi possível iniciar o OncoNexo. ${error.message}`);
  if (!mainWindow.isVisible()) mainWindow.show();
}

async function runSelfTest(url) {
  const healthResponse = await fetch(`${url}/health`);
  const health = await healthResponse.json();
  if (manager.getStatus().remote) {
    const loginResponse = await fetch(`${url}/login`);
    const loginHtml = await loginResponse.text();
    const result = {
      ok: healthResponse.ok
        && health?.data?.ok === true
        && loginResponse.ok
        && /<div\s+id=["']root["']/i.test(loginHtml)
        && /(OncoNexo|Gêmeo Digital Oncológico)/i.test(loginHtml),
      checks: {
        health: healthResponse.ok,
        frontend: loginResponse.ok,
        onlineRuntime: true,
        noLocalDatabaseRequired: true,
        noLocalAiRequired: true
      },
      health,
      status: manager.getStatus(),
      testedAt: new Date().toISOString(),
      dataClassification: "O autoteste remoto não cria nem altera registros clínicos"
    };
    const output = selfTestOutputArg || process.env.ONCONEXO_SELF_TEST_OUTPUT;
    if (output) await fs.writeFile(output, JSON.stringify(result, null, 2));
    if (!result.ok) throw new Error("O autoteste do ambiente online falhou.");
    return;
  }
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const registerResponse = await fetch(`${url}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Profissional Sintético de Teste",
      email: `smoke-${suffix}@example.invalid`,
      password: "TesteLocal!2026",
      role: "doctor",
      crm: "CRM-PE 999999",
      specialty: "Oncologia de teste",
      institution: "Ambiente sintético"
    })
  });
  const registration = await registerResponse.json();
  const token = registration?.data?.tokens?.accessToken;
  if (!registerResponse.ok || !token) throw new Error("O autoteste não conseguiu criar uma conta sintética.");
  const authorized = (pathname, init = {}) => fetch(`${url}${pathname}`, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers || {}) }
  });
  const aiStatus = await (await authorized("/api/ai/status")).json();
  const unauthenticatedAi = await fetch(`${url}/api/ai/status`);
  const credentials = { apiKey: "sk-synthetic-desktop-test-not-a-real-key", enabled: false };
  await saveAiSettings(app.getPath("userData"), credentials);
  const stored = await loadAiSettings(app.getPath("userData"));
  const encrypted = await fs.readFile(path.join(app.getPath("userData"), "secure", "openai.bin"));
  const onlineAiConfiguration = aiStatus.data?.configured === false
    && aiStatus.data?.enabled === false
    && unauthenticatedAi.status === 401
    && stored.apiKey === credentials.apiKey
    && !encrypted.includes(Buffer.from(credentials.apiKey))
    && !JSON.stringify(manager.getStatus()).includes(credentials.apiKey);
  if (!onlineAiConfiguration) throw new Error("Falha no teste de configuração protegida e acesso autenticado à IA.");
  const patientResponse = await authorized("/api/patients", {
    method: "POST",
    body: JSON.stringify({
      name: "Paciente Sintético de Teste",
      tumor_type: "pulmao - CPNPC adenocarcinoma",
      treatment_line: "1L / Observação ativa",
      ecog: 0,
      sex: "F",
      demographics: {
        synthetic: true,
        age: 54,
        stage: "II",
        treatment_intent: "Observação ativa",
        treatment_modality: "Observação ativa",
        weight_kg: 65,
        height_cm: 165,
        diagnosis_date: "2026-01-15"
      }
    })
  });
  const patientPayload = await patientResponse.json();
  const patientId = patientPayload?.data?.id;
  if (!patientResponse.ok || !patientId) throw new Error("O autoteste não conseguiu persistir e ler o paciente sintético.");

  async function createReviewedDocument({ fileName, documentType, collectedAt, biomarkers }) {
    const lines = biomarkers.map((item) => `${item.nome}: ${item.valor} ${item.unidade || ""}`.trim());
    const extractedText = [
      "DOCUMENTO CLÍNICO SINTÉTICO PARA AUTOTESTE. NÃO USAR EM ATENDIMENTO REAL.",
      `Data da coleta: ${collectedAt}`,
      ...lines
    ].join("\n");
    const items = biomarkers.map((item, index) => ({
      nome: item.nome,
      valorOriginal: item.valor,
      valorConfirmado: item.valor,
      unidade: item.unidade || "",
      origem: "autoteste_sintetico_confirmado",
      tipoValor: "numerico",
      trechoOriginal: lines[index]
    }));
    const response = await authorized(`/api/patients/${patientId}/documents`, {
      method: "POST",
      body: JSON.stringify({
        file_name: fileName,
        document_type: documentType,
        mime_type: "text/plain",
        size_bytes: Buffer.byteLength(extractedText),
        content_base64: Buffer.from(extractedText).toString("base64"),
        notes: "Fixture sintético do autoteste desktop.",
        processing_status: "processed",
        extracted_text: extractedText,
        structured_data: {
          data_coleta: collectedAt,
          synthetic_fixture: true,
          clinical_review: {
            confirmed: true,
            confirmed_at: new Date().toISOString(),
            confirmed_by_role: "doctor",
            source: "desktop_self_test",
            items
          }
        },
        extracted_biomarkers: biomarkers.map((item, index) => ({
          ...item,
          status: "dado_sintetico_confirmado",
          confidence: 1,
          source_page: 1,
          source_excerpt: lines[index]
        })),
        critical_findings: [],
        clinical_summary: "[DADO SINTÉTICO] Documento revisado para autoteste.",
        ocr_version: "synthetic-reviewed-1.0"
      })
    });
    if (!response.ok) throw new Error(`O autoteste não conseguiu persistir ${fileName}.`);
  }

  await createReviewedDocument({
    fileName: "AUTOTESTE_01_FUNCAO_RENAL.txt",
    documentType: "laboratorio",
    collectedAt: "2026-02-15",
    biomarkers: [{ nome: "Creatinina", valor: 0.9, unidade: "mg/dL" }]
  });
  await createReviewedDocument({
    fileName: "AUTOTESTE_02_IMAGEM_BASAL.txt",
    documentType: "imagem",
    collectedAt: "2026-01-15",
    biomarkers: [{ nome: "Volume tumoral observado", valor: 17.2, unidade: "cm3" }]
  });
  await createReviewedDocument({
    fileName: "AUTOTESTE_03_IMAGEM_ATUAL.txt",
    documentType: "imagem",
    collectedAt: "2026-02-15",
    biomarkers: [{ nome: "Volume tumoral observado", valor: 12.8, unidade: "cm3" }]
  });

  const twinResponse = await authorized(`/api/patients/${patientId}/simulation/digital-twin`);
  const twinPayload = await twinResponse.json();
  const twin = twinPayload?.data;
  const crcl = Number(twin?.parameters?.CrCl?.value);
  const currentVolume = Number(twin?.parameters?.V0?.value);
  const reviewedEvidence = twin?.biomarkerEngine?.normalizedEvidence?.filter((item) => (
    ["creatinine", "tumor_volume"].includes(item.key)
  )) || [];
  const clinicalNormalizationReview = twinResponse.ok
    && crcl >= 70 && crcl <= 80
    && currentVolume === 12.8
    && twin?.parameters?.V0?.source?.file_name === "AUTOTESTE_03_IMAGEM_ATUAL.txt"
    && reviewedEvidence.length >= 3
    && reviewedEvidence.every((item) => item.provenance?.reviewed_status === "confirmed");
  if (!clinicalNormalizationReview) {
    throw new Error("O autoteste detectou inconsistência em CrCl, volume atual, data clínica ou revisão humana.");
  }

  const simulationResponse = await authorized(`/api/patients/${patientId}/simulation/run`, {
    method: "POST",
    body: JSON.stringify({ n: 80, horizonDays: 30, stepHours: 24, treatmentCodes: [] })
  });
  const simulationPayload = await simulationResponse.json();
  const simulation = simulationPayload?.data;
  if (!simulationResponse.ok || !simulation?.id || simulation.audit_status !== "passed") {
    throw new Error(`O autoteste da simulação falhou: ${simulationPayload?.message || simulation?.audit_status || "sem resultado"}.`);
  }
  const reportResponse = await authorized("/api/reports", {
    method: "POST",
    body: JSON.stringify({
      patient_id: patientId,
      simulation_id: simulation.id,
      title: "Relatório sintético de autoteste",
      period: "Autoteste local",
      status: "finalizado",
      origin: "simulacao",
      model_version: simulation.engine_version,
      result_checksum: simulation.result_checksum,
      audit_snapshot: simulation.audit_result,
      generated_at: simulation.created_at || new Date().toISOString()
    })
  });
  const reportPayload = await reportResponse.json();
  if (!reportResponse.ok || !reportPayload?.data?.id) throw new Error("O autoteste não conseguiu persistir o relatório auditado.");
  const reportsResponse = await authorized("/api/reports");
  const reportsPayload = await reportsResponse.json();
  const reportReadable = reportsResponse.ok && reportsPayload.data.some((item) => item.id === reportPayload.data.id);
  const roundTripDir = path.join(app.getPath("userData"), "tmp");
  const roundTripBackup = path.join(roundTripDir, "self-test-roundtrip.oncobackup");
  await fs.mkdir(roundTripDir, { recursive: true });
  await manager.createBackup(roundTripBackup);

  const postBackupPatientResponse = await authorized("/api/patients", {
    method: "POST",
    body: JSON.stringify({
      name: "Registro Sintético Posterior ao Backup",
      tumor_type: "caso sintético descartável",
      ecog: 0,
      demographics: { synthetic: true, purpose: "backup-restore-roundtrip" }
    })
  });
  const postBackupPatient = await postBackupPatientResponse.json();
  if (!postBackupPatientResponse.ok || !postBackupPatient?.data?.id) {
    throw new Error("O autoteste não conseguiu preparar o cenário de restauração.");
  }

  await manager.restoreBackup(roundTripBackup);
  const removedAfterRestoreResponse = await authorized(`/api/patients/${postBackupPatient.data.id}`);
  const reportsAfterRestoreResponse = await authorized("/api/reports");
  const reportsAfterRestore = await reportsAfterRestoreResponse.json();
  const backupRestore = removedAfterRestoreResponse.status === 404
    && reportsAfterRestoreResponse.ok
    && reportsAfterRestore.data.some((item) => item.id === reportPayload.data.id);
  if (!backupRestore) throw new Error("O ciclo de backup e restauração não recompôs os dados esperados.");

  const result = {
    ok: healthResponse.ok && health?.data?.ok === true && reportReadable && backupRestore,
    checks: {
      health: healthResponse.ok,
      account: true,
      patientCreateRead: true,
      clinicalNormalizationReview,
      onlineAiConfiguration,
      simulation: true,
      reportPersistence: reportReadable,
      backupRestore,
      offlineRuntime: true
    },
    simulation: { id: simulation.id, engineVersion: simulation.engine_version, auditStatus: simulation.audit_status, checksum: simulation.result_checksum },
    health,
    status: manager.getStatus(),
    testedAt: new Date().toISOString(),
    dataClassification: "Somente dados sintéticos e impróprios para uso clínico"
  };
  const output = selfTestOutputArg || process.env.ONCONEXO_SELF_TEST_OUTPUT;
  if (output) await fs.writeFile(output, JSON.stringify(result, null, 2));
  if (!result.ok) throw new Error("O autoteste do aplicativo instalado falhou.");
}

async function startApplication() {
  if (startupPromise) return startupPromise;
  startupPromise = (async () => {
    try {
      if (!manager) manager = await createManager();
      send("desktop:status", manager.getStatus());
      const url = await manager.start();
      if (isSelfTest) {
        await runSelfTest(url);
        await manager.stop();
        app.exit(0);
        return url;
      }
      const aiStatus = manager.getStatus();
      if (!aiStatus.aiConfigured || !aiStatus.aiEnabled) {
        await waitForInitialAiSetup();
      } else {
        await manager.setupAi().catch(() => {});
      }
      send("desktop:finishing-startup", { message: "Tudo pronto. Estamos terminando de carregar seu ambiente clínico." });
      await loadApplicationWindow(url);
      return url;
    } catch (error) {
      await revealStartupError(error);
      throw error;
    } finally {
      startupPromise = null;
    }
  })();
  return startupPromise;
}

function registerIpc() {
  ipcMain.handle("desktop:get-status", () => manager?.getStatus() || { message: "Inicializando" });
  ipcMain.handle("desktop:retry-startup", async () => {
    finishInitialAiSetup("retry");
    await manager?.stop().catch(() => {});
    manager = await createManager();
    return startApplication().catch(() => null);
  });
  ipcMain.handle("desktop:configure-initial-ai", async (event, settings) => {
    assertLoadingSender(event);
    if (!manager) throw new Error("O OncoNexo ainda está preparando seu ambiente.");
    await manager.verifyAiCredentials(settings?.apiKey);
    const saved = await saveAiSettings(resolvePaths().userData, {
      apiKey: settings?.apiKey,
      enabled: true
    });
    await manager.applyAiSettings(saved);
    await manager.setupAi();
    return { ok: true, status: manager.getStatus() };
  });
  ipcMain.handle("desktop:finish-initial-ai", (event, mode) => {
    assertLoadingSender(event);
    if (!['online', 'limited'].includes(mode)) throw new Error("Modo de inicialização inválido.");
    finishInitialAiSetup(mode);
    return { ok: true };
  });
  ipcMain.handle("desktop:create-backup", async () => {
    if (!manager) throw new Error("Os serviços locais ainda não estão prontos.");
    const defaultPath = path.join(app.getPath("documents"), `OncoNexo-${new Date().toISOString().slice(0, 10)}.oncobackup`);
    const selected = await dialog.showSaveDialog(mainWindow, {
      title: "Criar backup criptografado",
      defaultPath,
      filters: [{ name: "Backup OncoNexo", extensions: ["oncobackup"] }]
    });
    if (selected.canceled || !selected.filePath) return { canceled: true };
    await manager.createBackup(selected.filePath);
    return { canceled: false, path: selected.filePath };
  });
  ipcMain.handle("desktop:restore-backup", async () => {
    if (!manager) throw new Error("Os serviços locais ainda não estão prontos.");
    const selected = await dialog.showOpenDialog(mainWindow, {
      title: "Restaurar backup do OncoNexo",
      properties: ["openFile"],
      filters: [{ name: "Backup OncoNexo", extensions: ["oncobackup"] }]
    });
    if (selected.canceled || !selected.filePaths[0]) return { canceled: true };
    const confirmation = await dialog.showMessageBox(mainWindow, {
      type: "warning",
      title: "Confirmar restauração",
      message: "A restauração substituirá os dados locais atuais.",
      detail: "Crie um backup antes de continuar. O aplicativo reiniciará os serviços locais durante o processo.",
      buttons: ["Cancelar", "Restaurar"],
      defaultId: 0,
      cancelId: 0,
      noLink: true
    });
    if (confirmation.response !== 1) return { canceled: true };
    await manager.createAutomaticBackup().catch(() => {});
    await manager.restoreBackup(selected.filePaths[0]);
    await mainWindow.reload();
    return { canceled: false };
  });
  const assertAiSender = (event) => {
    if (event.sender !== mainWindow?.webContents || event.senderFrame !== mainWindow.webContents.mainFrame
      || !manager?.backendUrl || new URL(event.senderFrame.url).origin !== manager.backendUrl) {
      throw new Error("Origem não autorizada para configurar a IA.");
    }
  };
  ipcMain.handle("desktop:save-ai", async (event, settings) => {
    assertAiSender(event);
    const saved = await saveAiSettings(resolvePaths().userData, settings || {});
    return manager.applyAiSettings(saved);
  });
  ipcMain.handle("desktop:setup-ai", async (event) => {
    assertAiSender(event);
    if (!manager) throw new Error("Os serviços locais ainda não estão prontos.");
    const status = await manager.setupAi();
    return { canceled: false, status };
  });
  ipcMain.handle("desktop:open-data-folder", async () => shell.openPath(resolvePaths().userData));
  ipcMain.handle("desktop:quit", () => app.quit());
}

app.on("second-instance", () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

app.on("before-quit", (event) => {
  if (quitting || !manager) return;
  event.preventDefault();
  quitting = true;
  manager.stop().finally(() => app.quit());
});

app.whenReady().then(async () => {
  if (cloudMigrationOutputArg) {
    try {
      if (app.isPackaged) throw new Error("A exportação administrativa não está disponível no aplicativo distribuído.");
      const result = await exportCloudMigration({
        projectRoot,
        userDataPath: app.getPath("userData"),
        outputPath: path.resolve(cloudMigrationOutputArg),
        safeStorage,
        trustLocal: process.env.ONCONEXO_MIGRATION_TRUST_LOCAL === "1"
      });
      process.stdout.write(JSON.stringify({ ok: true, ...result }, null, 2));
      app.exit(0);
    } catch (error) {
      process.stderr.write(`${error.message}\n`);
      app.exit(1);
    }
    return;
  }
  registerIpc();
  if (!manager) manager = await createManager();
  if (!isSelfTest) await createWindow({ showLoading: !manager.getStatus().remote });
  await startApplication().catch(async (error) => {
    if (!isSelfTest) return;
    const output = selfTestOutputArg || process.env.ONCONEXO_SELF_TEST_OUTPUT;
    if (output) {
      await fs.mkdir(path.dirname(output), { recursive: true });
      await fs.writeFile(output, JSON.stringify({ ok: false, error: error.message, testedAt: new Date().toISOString() }, null, 2));
    }
    await manager?.stop().catch(() => {});
    app.exit(1);
  });
});

app.on("activate", async () => {
  if (mainWindow || isSelfTest || cloudMigrationOutputArg) return;
  try {
    await createWindow({ showLoading: !manager?.getStatus().remote });
    await startApplication();
  } catch {
    // O erro de inicialização já é apresentado na janela.
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
