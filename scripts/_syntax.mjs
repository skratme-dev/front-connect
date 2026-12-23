/** Sintaxis de todos los módulos en un solo proceso (equivale a node --check por archivo). Lo lanza check-public.mjs. */
import fs from 'node:fs';
import vm from 'node:vm';
let bad = 0;
JSON.parse(fs.readFileSync(0, 'utf8')).forEach((f) => { try { new vm.SourceTextModule(fs.readFileSync(f, 'utf8'), { identifier: f }); } catch (e) { bad += 1; console.error(`${f}: ${e.message}`); } });
process.exit(bad ? 1 : 0);
