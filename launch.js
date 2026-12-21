import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

spawn(fileURLToPath(new URL('./desktop-app/Emblem.exe', import.meta.url)), ['--game=fortunes-weave'], {
  detached: true, stdio: 'ignore'
}).unref();
