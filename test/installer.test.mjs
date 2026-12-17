import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFile, copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = await mkdtemp(join(tmpdir(), 'overserve-'));
process.env.HOME = process.env.USERPROFILE = join(root, 'home');
process.env.XDG_CONFIG_HOME = join(root, 'config');
process.env.CODEX_HOME = join(root, 'home', '.codex');
process.env.CLAUDE_CONFIG_DIR = join(root, 'home', '.claude');
const { apply } = await import('../installer.mjs');
const { installSkills } = await import('skills');
const bundled = fileURLToPath(new URL('../skills/overserve/SKILL.md', import.meta.url));
const name = 'duo-safari-side-toolbar';

test.after(async () => rm(root, { recursive: true, force: true }));

async function fixture(scope = 'project') {
  const dir = await mkdtemp(join(root, 'case-'));
  const cwd = join(dir, 'project');
  const source = join(dir, 'skill');
  await mkdir(cwd);
  await mkdir(source);
  const file = join(source, 'SKILL.md');
  await copyFile(bundled, file);
  const options = { cwd, scope, telemetry: false };
  return {
    file, cwd, source, options,
    run: (cmd, agents = []) => apply(cmd, options, agents, source),
    path: (folder = '.agents', id = 'overserve') => join(cwd, folder, 'skills', id, 'SKILL.md')
  };
}

test('project install, update and uninstall across shared and linked agents', async () => {
  const f = await fixture();
  await f.run('install', ['codex', 'cursor', 'claude-code']);
  await appendFile(f.file, '\nNew instructions\n');
  await f.run('update');
  for (const folder of ['.agents', '.claude']) {
    assert.equal(await readFile(f.path(folder), 'utf8'), await readFile(f.file, 'utf8'));
  }
  await f.run('uninstall');
  for (const folder of ['.agents', '.claude']) await assert.rejects(readFile(f.path(folder)), { code: 'ENOENT' });
});

test('upgrade verifies replacement before removing the old skill', async () => {
  const f = await fixture();
  const old = '---\nname: ' + name + '\ndescription: Legacy\n---\nOriginal\n';
  await writeFile(f.file, old);
  await installSkills(f.source, { ...f.options, agents: ['codex', 'claude-code'] });
  await assert.rejects(f.run('update'));
  assert.equal(await readFile(f.path('.agents', name), 'utf8'), old);
  await copyFile(bundled, f.file);
  const result = await f.run('update');
  assert.ok(result.migrated);
  for (const folder of ['.agents', '.claude']) {
    await assert.rejects(readFile(f.path(folder, name)), { code: 'ENOENT' });
    assert.equal(await readFile(f.path(folder), 'utf8'), await readFile(f.file, 'utf8'));
  }
});

for (const scope of ['project', 'global']) {
  test(scope + ' edits survive update and uninstall', async () => {
    const f = await fixture(scope);
    const { paths } = await f.run('install', ['codex']);
    assert.ok(paths[0].startsWith(root));
    const file = join(paths[0], 'SKILL.md');
    await appendFile(file, '\nMy local edits\n');
    for (const command of ['update', 'uninstall']) await assert.rejects(f.run(command), /Local changes/);
    assert.match(await readFile(file, 'utf8'), /My local edits/);
  });
}

test('preserve untracked or unparseable skills', async () => {
  const f = await fixture();
  await mkdir(join(f.cwd, '.agents/skills/overserve'), {recursive:true});
  await writeFile(f.path(), 'Local instructions');
  await assert.rejects(f.run('install', ['codex']));
  assert.equal(await readFile(f.path(), 'utf8'), 'Local instructions');
});

test('help, version and invalid arguments work offline', async () => {
  const { cwd } = await fixture();
  const run = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('../cli.mjs', import.meta.url)), ...args], {cwd, encoding:'utf8'});
  assert.match(run('--help').stdout, /npx overserve update/);
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url)));
  assert.equal(run('--version').stdout.trim(), pkg.version);
  assert.equal(run('uninstall', '-a', 'codex', '-y').status, 1);
  assert.equal(run('-a', 'invalid-agent').status, 1);
});
