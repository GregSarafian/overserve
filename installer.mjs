import { createHash } from 'node:crypto';
import { lstat, readFile, realpath, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { getSupportedAgents, installSkills, listSkills, removeSkills } from 'skills';

export const source = 'https://sarafian.me/overserve/SKILL.md';
const legacy = 'duo-safari-side-toolbar';
const current = 'overserve';

// A shared .agents/skills installation can have zero agent-specific links.
// Keep those installations usable even if the original editor isn't running.
export async function inspect(options, url = source) {
  const { skills, lockFiles } = await listSkills(options);
  const owned = skills.filter(s => [legacy, current].includes(s.name) && s.source === url);
  const conflict = skills.find(s => s.name === current && s.source !== url);
  const agents = new Set();
  for (const entry of owned) {
    for (const id of entry.agents) agents.add(id);
    if (!entry.agents.length) agents.add('codex');
  }
  return { owned, conflict, agents: [...agents], lockFile: lockFiles[options.scope] };
}

async function checkFiles(entry, lockFile) {
  if (entry.status !== 'tracked') throw new Error('Local changes found. Back up and reconcile ' + entry.path + ' before continuing.');
  const paths = new Set([entry.path, ...entry.targets.map(t => t.path)]);
  const original = await readFile(join(entry.path, 'SKILL.md'));
  // The Skills API reports global edits as tracked. Verify the single-file
  // skill against the stored hash for both global and project lock formats.
  const locked = JSON.parse(await readFile(lockFile, 'utf8')).skills[entry.name];
  const hash = createHash('sha256').update('SKILL.md\0' + original.length + '\0').update(original).digest('hex');
  if (hash !== (locked.computedHash ?? locked.skillFolderHash)) {
    throw new Error('Local changes found in ' + entry.path + '. Back them up before continuing.');
  }
  for (const path of paths) {
    const files = await readdir(path);
    if (files.length !== 1 || files[0] !== 'SKILL.md' ||
        !(await readFile(join(path, 'SKILL.md'))).equals(original)) {
      throw new Error('Found extra or edited files in ' + path + '. Back them up before continuing.');
    }
    const target = entry.targets.find(t => t.path === path);
    if (target?.mode === 'symlink' && await realpath(path) !== await realpath(entry.path)) {
      throw new Error('Unexpected skill link at ' + path);
    }
  }
}

// Also guard directories with no valid frontmatter, which listSkills skips.
async function checkDestinations(options, entries, names) {
  const known = new Set(entries.flatMap(e => [e.path, ...e.targets.map(t => t.path)]));
  const dirs = new Set(getSupportedAgents().map(agent => options.scope === 'global'
    ? agent.globalSkillsDir : join(options.cwd ?? process.cwd(), agent.projectSkillsDir)));
  for (const dir of dirs) {
    if (!dir) continue;
    for (const name of names) {
      const path = join(dir, name);
      if (known.has(path)) continue;
      try {
        await lstat(path);
      } catch (err) {
        if (err.code === 'ENOENT') continue;
        throw err;
      }
      throw new Error('An unmanaged skill exists at ' + path + '. No files changed.');
    }
  }
}

async function remove(entries, options) {
  if (!entries.length) return;
  const result = await removeSkills(entries.map(s => s.name), options);
  if (result.failed.length) throw new Error(result.failed.map(f => f.message).join('\n'));
}

export async function apply(action, options, agents, url = source) {
  const { owned, conflict, agents: existing, lockFile } = await inspect(options, url);
  if (action !== 'uninstall' && conflict) {
    throw new Error('Another skill already uses ' + conflict.path + '. No files changed.');
  }
  if (action !== 'install' && !owned.length) {
    throw new Error('OverServe was not found in this scope. Check the project folder or the -g flag.');
  }
  for (const entry of owned) await checkFiles(entry, lockFile);
  const names = new Set(owned.map(s => s.name));
  if (action !== 'uninstall') names.add(current);
  await checkDestinations(options, owned, names);
  if (action === 'uninstall') {
    await remove(owned, options);
    return;
  }

  const previous = owned.filter(s => s.name === legacy);
  const targets = [...new Set([...agents, ...existing])];
  if (!targets.length) throw new Error('Choose an agent with -a codex, -a claude-code or -a cursor.');
  const result = await installSkills(url, {
    ...options, skills: [current], agents: targets, mode: 'symlink'
  });
  if (result.failed.length || result.skipped.length || !result.installed.length) {
    throw new Error(result.failed.map(f => f.message).join('\n') || 'Some agents could not be installed. Check their skills directories.');
  }
  // Keep legacy files if download or installation failed.
  for (const target of result.installed) {
    const file = await readFile(join(target.path, 'SKILL.md'), 'utf8');
    if (!/^name: overserve\s*$/m.test(file)) throw new Error('Could not verify the installed skill.');
  }
  await remove(previous, options);
  return {
    migrated: previous.length > 0,
    paths: [...new Set(result.installed.flatMap(t => [t.canonicalPath ?? t.path, t.path]))]
  };
}
