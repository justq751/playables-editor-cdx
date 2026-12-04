import {readFileSync,readdirSync} from 'node:fs';
import {dirname} from 'node:path';
const path=process.argv[2]; const html=readFileSync(path,'utf8');
if (/<script\b[^>]*\bsrc\s*=/i.test(html)||/<link\b(?=[^>]*\brel\s*=\s*["']?stylesheet)[^>]*\bhref\s*=/i.test(html)||readdirSync(dirname(path)).length!==1) {console.error('Build must contain exactly one self-contained HTML');process.exit(1);}
console.log('Single-file build verified: '+path);
