// Starts both halves together: the scanner (evidence-poc) and Fair Refund (jury).
// Ports can be changed with SCANNER_PORT and JURY_PORT.
'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const scannerPort = process.env.SCANNER_PORT || '4173';
// A host such as Render tells the app which port to listen on through PORT.
const juryPort = process.env.JURY_PORT || process.env.PORT || '3000';
const scannerUrl = `http://127.0.0.1:${scannerPort}`;

if (!fs.existsSync(path.join(__dirname, 'jury/web/dist/index.html'))) {
  console.error('The jury front end is not built yet. Run "npm run setup" first.');
  process.exit(1);
}

const children = [
  ['scanner', 'evidence-poc', ['server/server.cjs'], { PORT: scannerPort }],
  ['jury', 'jury', ['--env-file-if-exists=.env', 'server.js'], { PORT: juryPort, SCANNER_URL: scannerUrl }],
].map(([name, dir, args, env]) => {
  const child = spawn(process.execPath, args, {
    cwd: path.join(__dirname, dir),
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const tag = (chunk) => String(chunk).split('\n').filter(Boolean).forEach((line) => console.log(`[${name}] ${line}`));
  child.stdout.on('data', tag);
  child.stderr.on('data', tag);
  child.on('exit', (code) => {
    console.log(`[${name}] stopped (code ${code})`);
    stopAll();
  });
  return child;
});

let stopping = false;
function stopAll() {
  if (stopping) return;
  stopping = true;
  children.forEach((child) => child.kill());
  setTimeout(() => process.exit(0), 300);
}
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

console.log(`Scanner:     ${scannerUrl}`);
console.log(`Fair Refund: http://localhost:${juryPort}`);
