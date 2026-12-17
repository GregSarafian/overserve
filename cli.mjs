#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { relative } from 'node:path';
import { readFileSync } from 'node:fs';
import { autocomplete, confirm, isCancel, select } from '@clack/prompts';
import { detectAgents, getSupportedAgents } from 'skills';
import { apply, inspect } from './installer.mjs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));
const interactive = process.stdin.isTTY && process.stdout.isTTY;
const purple = text => process.stdout.isTTY && !('NO_COLOR' in process.env)
  ? '\x1b[1;38;2;155;112;255m' + text + '\x1b[0m' : text;
const help = `OverServe by Greg Sarafian

  npx overserve                   Choose an agent for this project
  npx overserve -a codex          Install directly for Codex
  npx overserve -a claude-code    Install directly for Claude Code
  npx overserve -a cursor         Install directly for Cursor
  npx overserve update            Refresh the skill and migrate older installs
  npx overserve uninstall         Remove OverServe from this project
  npx overserve --version         Print the installer version

  -a, --agent <id>    Repeat to install for multiple agents
  -g, --global        Use your account instead of this project
  -y, --yes           Skip prompts. With no agent, use the only detected
                      agent or the shared skills folder.
  -h, --help          Show this guide

  https://sarafian.me/overserve/`;

async function chooseAgent(supported, options, quick) {
  const { agents } = await detectAgents(options);
  const detected = new Set(agents.map(a => a.id));
  if (quick) return agents.length === 1 ? agents[0].id : 'universal';
  const primary = new Set(['codex', 'claude-code', 'cursor']);
  const choices = supported.map(a => ({
    value: a.id, label: a.name, hint: detected.has(a.id) ? 'Detected' : undefined
  }));
  const top = choices.filter(c => primary.has(c.value) || c.hint)
    .sort((a, b) => Number(!!b.hint) - Number(!!a.hint)).slice(0, 5);
  const choice = await select({
    message: options.scope === 'global' ? 'Which agent should use OverServe across projects?' : 'Which agent should use OverServe in this project?',
    options: [...top, { value: 'other', label: 'Other…' }]
  });
  return choice === 'other' ? autocomplete({
    message: 'Search for an agent', options: choices, maxItems: 6
  }) : choice;
}

async function run() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      agent: { type: 'string', short: 'a', multiple: true, default: [] },
      global: { type: 'boolean', short: 'g' },
      yes: { type: 'boolean', short: 'y' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' }
    }
  });
  if (values.version) return console.log(version);
  if (values.help) return console.log(help);
  const action = positionals[0] || 'install';
  if (positionals.length > 1 || !['install', 'update', 'uninstall'].includes(action)) {
    throw new Error('Unknown command. Run npx overserve --help for examples.');
  }
  const options = {
    scope: values.global ? 'global' : 'project', telemetry: false,
    onWarning: warning => console.warn(warning.message ?? warning)
  };
  const scope = values.global ? 'your account' : 'this project';
  const supported = getSupportedAgents().filter(a => !values.global || a.globalSkillsDir);
  const agents = values.agent;
  if (action !== 'install' && agents.length) throw new Error('Update and uninstall apply to all OverServe targets in the selected scope. Omit -a.');
  for (const id of agents) {
    if (!supported.some(a => a.id === id)) throw new Error('Unknown agent "' + id + '". Try codex, claude-code or cursor.');
  }

  console.log('\n  ' + purple('OverServe') + '  by Greg Sarafian\n');
  if (action === 'install') {
    console.log('  Extend your background behind Safari controls on iPhone Duo.\n');
    if (!agents.length) {
      const agent = await chooseAgent(supported, options, values.yes || !interactive);
      if (isCancel(agent)) return console.log('Cancelled.');
      agents.push(agent);
    }
  }
  if (action === 'uninstall' && !values.yes) {
    if (!interactive) throw new Error('Pass --yes to confirm removal from ' + scope + '.');
    if (!(await inspect(options)).owned.length) return console.log('  OverServe is not installed in ' + scope + '.');
    const answer = await confirm({ message: 'Remove OverServe from ' + scope + '?', initialValue: false });
    if (isCancel(answer) || !answer) return console.log('Cancelled.');
  }

  const result = await apply(action, options, agents);
  if (action === 'uninstall') return console.log('  ' + purple('✓') + ' OverServe removed from ' + scope + '.\n');
  const verb = result.migrated ? 'Upgraded' : action === 'update' ? 'Updated' : 'Installed';
  console.log('  ' + purple('✓') + ' ' + verb + ' OverServe for ' + scope + '.');
  for (const path of result.paths) console.log('    ' + (values.global ? path : relative(process.cwd(), path)));
  console.log('\n  Open a new chat in your coding agent and try\n');
  console.log('  “Use OverServe to extend my background behind Safari’s side toolbar on iPhone Duo.”\n');
  console.log('  https://sarafian.me/overserve/\n');
}

run().catch(error => {
  console.error('OverServe — ' + error.message);
  process.exitCode = 1;
});
