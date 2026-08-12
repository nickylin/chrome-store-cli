import type { Command } from 'commander';
import { registerInitCommand } from './init.js';
import { registerChecklistCommand } from './checklist.js';
import { registerPrepareCommand } from './prepare.js';
import { registerPackCommand } from './pack.js';
import { registerUploadCommand } from './upload.js';
import { registerPublishCommand } from './publish.js';
import { registerDoctorCommand } from './doctor.js';
import { registerConfigCommand } from './config.js';
import { registerStatusCommand } from './status.js';
import { registerRejectHelpCommand } from './reject-help.js';
import { registerActionInitCommand } from './action-init.js';
import { registerPermissionsCommand } from './permissions.js';
import { registerFirefoxCommand } from './firefox.js';
import { registerEdgeCommand } from './edge.js';
import { registerMultiCommand } from './multi.js';
import { registerReportCommand } from './report.js';
import { registerVersionCommand } from './version.js';
import { registerPreflightCommand } from './preflight.js';
import { registerAuthCommand } from './auth.js';
import { registerReleaseCommand } from './release.js';
import { registerListCommand } from './list.js';
import { registerScanCommand } from './scan.js';
import { registerAdaptCommand } from './adapt.js';
import { registerWhatsNewCommand } from './whatsnew.js';
import { registerTutorialCommand } from './tutorial.js';
import { registerReviewNotesCommand } from './review-notes.js';
import { registerDashboardFillCommand } from './dashboard-fill.js';
import { registerMaterialsCommand } from './materials.js';
import { registerSkillCommand } from './skill.js';
import { registerPoliciesCommand } from './policies.js';

/**
 * Register all CLI commands.
 * Plugins may append additional commands via loadPlugins().
 */
export function registerCommands(program: Command): void {
  // Phase 1 — MVP
  registerInitCommand(program);
  registerChecklistCommand(program);
  registerPrepareCommand(program);
  registerPackCommand(program);
  registerUploadCommand(program);
  registerPublishCommand(program);
  registerDoctorCommand(program);
  registerConfigCommand(program);

  // Phase 2 — Experience
  registerStatusCommand(program);
  registerRejectHelpCommand(program);
  registerActionInitCommand(program);
  registerPermissionsCommand(program);
  registerVersionCommand(program);

  // Phase 3 — Ecosystem / multi-store
  registerFirefoxCommand(program);
  registerEdgeCommand(program);
  registerMultiCommand(program);
  registerReportCommand(program);

  // DX upgrades
  registerPreflightCommand(program);
  registerAuthCommand(program);
  registerReleaseCommand(program);
  registerListCommand(program);
  registerScanCommand(program);
  registerAdaptCommand(program);
  registerWhatsNewCommand(program);
  registerTutorialCommand(program);
  registerReviewNotesCommand(program);
  registerDashboardFillCommand(program);
  registerMaterialsCommand(program);
  registerSkillCommand(program);
  registerPoliciesCommand(program);
}
