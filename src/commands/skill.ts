import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, mkdir, rm } from 'node:fs/promises';
import type { Command } from 'commander';
import { pathExists } from '../utils/fs.js';
import { logger } from '../utils/logger.js';
import { homedir } from 'node:os';

function packageRootFromBundle(): string {
  // Bundled entry: dist/bin/cws.js → package root is ../..
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, '../..');
}

async function resolveSkillSource(): Promise<string> {
  const root = packageRootFromBundle();
  const candidates = [
    path.join(root, 'skills', 'chrome-store-cli'),
    path.join(root, '.cursor', 'skills', 'chrome-store-cli'),
    path.resolve(process.cwd(), 'skills', 'chrome-store-cli'),
    path.resolve(process.cwd(), '.cursor', 'skills', 'chrome-store-cli'),
  ];
  for (const dir of candidates) {
    if (await pathExists(path.join(dir, 'SKILL.md'))) return dir;
  }
  throw new Error(
    'Skill source not found. Expected skills/chrome-store-cli/SKILL.md in the package.',
  );
}

async function installSkillDir(src: string, dest: string): Promise<void> {
  await mkdir(path.dirname(dest), { recursive: true });
  await rm(dest, { recursive: true, force: true });
  await mkdir(dest, { recursive: true });
  await cp(src, dest, { recursive: true });
}

export function registerSkillCommand(program: Command): void {
  const skill = program
    .command('skill')
    .description('Install or show the cross-project Agent Skill for chrome-store-cli');

  skill
    .command('install')
    .description(
      'Install Agent Skill into ~/.cursor/skills (and ~/.agents/skills when present)',
    )
    .option('--project', 'Also install into ./.cursor/skills of the current project', false)
    .action(async (options: { project?: boolean }) => {
      try {
        const src = await resolveSkillSource();
        const home = homedir();
        const targets = [path.join(home, '.cursor', 'skills', 'chrome-store-cli')];
        const agentsDir = path.join(home, '.agents', 'skills');
        if (await pathExists(path.join(home, '.agents'))) {
          targets.push(path.join(agentsDir, 'chrome-store-cli'));
        }
        if (options.project) {
          targets.push(
            path.resolve(process.cwd(), '.cursor', 'skills', 'chrome-store-cli'),
          );
        }

        for (const dest of targets) {
          await installSkillDir(src, dest);
          logger.success(`Installed → ${dest}`);
        }

        const claudeSkills = path.join(home, '.claude', 'skills');
        const agentsSkill = path.join(agentsDir, 'chrome-store-cli');
        if (await pathExists(agentsSkill)) {
          await mkdir(claudeSkills, { recursive: true });
          const link = path.join(claudeSkills, 'chrome-store-cli');
          await rm(link, { recursive: true, force: true });
          const { symlink } = await import('node:fs/promises');
          await symlink(agentsSkill, link);
          logger.info(`Linked    → ${link}`);
        }

        logger.blank();
        logger.success('Skill ready. In any extension repo, ask the agent to use chrome-store-cli.');
        logger.dim('Or via skills.sh CLI: npx skills add nickylin/chrome-store-cli -g -y');
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  skill
    .command('path')
    .description('Print the packaged skill source path')
    .action(async () => {
      try {
        console.log(await resolveSkillSource());
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });
}
