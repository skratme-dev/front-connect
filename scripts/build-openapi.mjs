/**
 * Genera openapi.yaml a partir de scripts/openapi/spec.mjs.
 * Uso: npm run openapi
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spec } from './openapi/spec.mjs';
import { render } from './openapi/yaml.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const YAML_PATH = join(ROOT, 'openapi.yaml');
export const HEADER = '# Generado por scripts/build-openapi.mjs desde scripts/openapi/spec.mjs. No editar a mano: edita spec.mjs y ejecuta `npm run openapi`.\n';

export function buildYaml() { return render(spec, HEADER); }

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  mkdirSync(dirname(YAML_PATH), { recursive: true });
  writeFileSync(YAML_PATH, buildYaml());
  console.log('Escrito', YAML_PATH);
}
