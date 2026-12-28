// Checks a saved game record: npm run check record.json
import { readFileSync } from 'node:fs';
import { check } from '../public/fair.js';

const file = process.argv[2];
if (!file) { console.error('Tell me which record to check: npm run check record.json'); process.exit(1); }
const r = await check(JSON.parse(readFileSync(file, 'utf8')));
console.log(r.ok ? `All ${r.rolls} rolls are honest.` : `Something is wrong. ${r.why}`);
process.exit(r.ok ? 0 : 1);
