import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = ['src', 'server'];
const SECRET_PATTERNS = [
  {name: 'Google API Key', regex: /AIza[0-9A-Za-z_-]{35}/g},
  {name: 'OpenAI / Stripe Secret Key', regex: /\b(sk|rk)_(live|test)_[0-9A-Za-z]{16,}/g},
  {name: 'GitHub Token', regex: /\b(ghp|gho|ghu|ghs)_[0-9A-Za-z]{20,}/g},
  {name: 'Hardcoded Private Key', regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g},
];

let issues = 0;

function scanDir(dirPath) {
  if (!fs.existsSync(dirPath)) return;
  for (const entry of fs.readdirSync(dirPath, {withFileTypes: true})) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      scanDir(full);
    } else if (/\.(ts|tsx|js|mjs|json)$/.test(entry.name)) {
      const content = fs.readFileSync(full, 'utf8');
      for (const pat of SECRET_PATTERNS) {
        if (pat.regex.test(content)) {
          console.error(`ERROR: Possible ${pat.name} found in ${path.relative(ROOT, full)}`);
          issues += 1;
        }
      }
      if (full.includes(`${path.sep}src${path.sep}`) && /GEMINI_API_KEY|SUPABASE_SERVICE_ROLE_KEY/.test(content)) {
        console.error(`ERROR: Server secret referenced in client code: ${path.relative(ROOT, full)}`);
        issues += 1;
      }
    }
  }
}

for (const d of SCAN_DIRS) {
  scanDir(path.join(ROOT, d));
}

if (!fs.existsSync(path.join(ROOT, '.env.example'))) {
  console.error('ERROR: .env.example is missing.');
  issues += 1;
}

if (issues > 0) {
  console.error(`Safety check failed with ${issues} issue(s).`);
  process.exit(1);
}

console.log('Pre-deploy safety check passed: zero exposed secrets found.');
