// The declared surface parity fixture: one mutation-driven check over the inventory, the template
// files, the budgets and the closed renderer map. The clean table returns no violation; every
// failure is paired with the mutation that must produce it.
export const templateSlots = text => [...new Set([...String(text).matchAll(/\{\{([^{}]+)\}\}/g)].map(([, name]) => name))];

const recipeTokens = carrier => [...String(carrier ?? '').matchAll(/\bjust ([a-z][a-z0-9-]*)/g)].map(([, name]) => name);

export function surfaceViolations({ surfaces, templates = {}, budgets = {}, renderers = {}, messageRecipes = [] } = {}) {
  const problems = [];
  const rows = surfaces?.surfaces ?? [];
  const ids = new Set();
  for (const row of rows) {
    if (ids.has(row.id)) problems.push(`${row.id}: duplicate surface id`);
    ids.add(row.id);
    if (row.class === 'free-prose') {
      if (Object.hasOwn(row, 'template')) problems.push(`${row.id}: free-prose row owns a template`);
      if (row.slots !== undefined) problems.push(`${row.id}: free-prose row declares slots`);
      if (Object.hasOwn(renderers, row.id)) problems.push(`${row.id}: free-prose row has a renderer`);
      if (templates[`routes/${row.id}.md`] !== undefined) problems.push(`${row.id}: free-prose row has a template file routes/${row.id}.md`);
    } else {
      if (!row.template) problems.push(`${row.id}: missing template`);
      else if (!Object.hasOwn(templates, row.template)) problems.push(`${row.id}: template ${row.template} is missing`);
      else {
        const placeholders = templateSlots(templates[row.template]).sort();
        const declared = (row.slots ?? []).map(slot => slot.name).sort();
        if (JSON.stringify(placeholders) !== JSON.stringify(declared))
          problems.push(`${row.id}: template slots ${placeholders.join(', ') || 'none'} ≠ declared ${declared.join(', ') || 'none'}`);
      }
      if (row.slots) {
        const names = row.slots.map(slot => slot.name);
        if (new Set(names).size !== names.length) problems.push(`${row.id}: slot list is not distinct`);
      }
      if (!Object.hasOwn(renderers, row.id)) problems.push(`${row.id}: no renderer in the closed map`);
    }
    if (row.budgets === 'none') {
      if (row.class !== 'free-prose') problems.push(`${row.id}: shaped surface declares no budget`);
    } else {
      for (const key of row.budgets ?? []) {
        if (!Object.hasOwn(budgets, key) || !Number.isInteger(budgets[key]) || budgets[key] < 1)
          problems.push(`${row.id}: budget key ${key} is absent from routes/budgets.json`);
      }
    }
  }
  for (const id of Object.keys(renderers))
    if (!ids.has(id)) problems.push(`renderer ${id} is absent from the table`);
  for (const path of Object.keys(templates)) {
    if (!path.startsWith('routes/') || !path.endsWith('.md')) continue;
    if (!rows.some(row => row.class !== 'free-prose' && row.template === path))
      problems.push(`template file ${path} is absent from the table`);
  }
  for (const recipe of messageRecipes)
    if (!rows.some(row => recipeTokens(row.carrier).includes(recipe)))
      problems.push(`justfile message recipe ${recipe} is absent from the table`);
  for (const row of rows)
    for (const recipe of recipeTokens(row.carrier))
      if (!messageRecipes.includes(recipe))
        problems.push(`${row.id}: carrier recipe just ${recipe} is absent from the justfile`);
  return problems;
}

/** The free-prose boundary reads once in the guide's Agent message surfaces section, and no other
 *  carrier states it or teaches a template for a free-prose surface. */
export const FREE_PROSE_IDS = ['iteration-journal', 'spec-page', 'epic-body-narrative'];
const BOUNDARY_SECTION = /^## Agent message surfaces\n+([\s\S]*?)\n\n## /m;

export function boundaryViolations({ guide, carriers = {} } = {}) {
  const problems = [];
  const match = BOUNDARY_SECTION.exec(guide ?? '');
  if (!match) return ['docs/factory.md: no Agent message surfaces section'];
  const section = match[1].replace(/\s+/g, ' ');
  for (const term of ['routes/surfaces.json', 'routes/budgets.json', 'template', 'recipe', 'free-prose',
    'free-prose boundary', ...FREE_PROSE_IDS, 'pr_body_words', 'journal_words'])
    if (!section.includes(term)) problems.push(`docs/factory.md Agent message surfaces: no ${term}`);
  for (const [path, text] of Object.entries(carriers)) {
    if (path === 'docs/factory.md') continue;
    if (/^## Agent message surfaces$/m.test(text)) problems.push(`${path}: states a second Agent message surfaces section`);
    if (/<spec-template>|<issue-template>|## Merge Danger|## Summary\b/.test(text))
      problems.push(`${path}: teaches a template for a free-prose surface`);
    for (const id of FREE_PROSE_IDS)
      if (new RegExp(`routes/${id}\\.md`).test(text)) problems.push(`${path}: names a template file for free prose ${id}`);
  }
  return problems;
}
