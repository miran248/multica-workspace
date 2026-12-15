/** Render and execute the declared workspace property write: `just property <create|update> [name]`
 *  reads `templates/default.json` through the catalog loader and sends the sync plan's argv through
 *  the one platform runner under the credentials this shell carries. */
import { parseArgs } from 'node:util';
import { ROOT, loadTemplate } from './config.js';
import { entrypoint } from './cli.js';
import { run } from './platform.js';

const USAGE = `property <create|update> [name]

Renders the declared workspace property's platform command from templates/default.json and
executes it under the credentials this shell carries: create takes the declared name, type,
description and options; update takes the declared name, description and options with no --type,
so --option replaces the whole list while existing option ids and their values survive. The name
defaults only when the declaration carries one property and must be declared.`;

const VERBS = ['create', 'update'];

function declaredProperty(catalog, name) {
  const properties = Object.values(catalog.properties ?? {});
  const declared = properties.map(property => property.name);
  const list = declared.length ? declared.join(', ') : 'no properties';
  if (name === undefined || name === null) {
    if (!properties.length) throw new Error('The catalog declares no properties');
    if (properties.length > 1) throw new Error(`The catalog declares ${list}; name the property to write`);
    return properties[0];
  }
  const property = properties.find(item => item.name === name);
  if (!property) throw new Error(`Undeclared property ${name}; the catalog declares ${list}`);
  return property;
}

/** The platform argv the sync plan emits for the same declaration. `create` carries the type;
 *  `update` carries no `--type` and repeats `--option` for every declared option in order. */
export function propertyArgv(catalog, verb, name) {
  if (!VERBS.includes(verb)) throw new Error(USAGE);
  const property = declaredProperty(catalog, name);
  const options = property.options.flatMap(option => ['--option', option]);
  if (verb === 'create')
    return ['property', 'create', '--name', property.name, '--type', property.type,
      '--description', property.description, ...options];
  return ['property', 'update', property.name, '--name', property.name,
    '--description', property.description, ...options];
}

export function property(options = {}) {
  const { root = ROOT, runner = run, verb, name } = options;
  const argv = propertyArgv(loadTemplate('default', root), verb, name);
  return runner('', ...argv);
}

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [verb, name, ...extra] = parsed.positionals;
  if (!VERBS.includes(verb) || extra.length) throw new Error(USAGE);
  const result = property({ root: ROOT, verb, name });
  console.log(JSON.stringify(result, null, 2));
}

entrypoint(import.meta.url, main);
