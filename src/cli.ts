#!/usr/bin/env node
import { runEmailCommand } from './development.js';

try {
  await runEmailCommand(process.argv.slice(2), process.env);
} catch {
  console.error(
    'Email command failed. Check the command, configuration, recipient allowlist, and transport. For mailpit, install the native binary on PATH.'
  );
  process.exitCode = 1;
}
