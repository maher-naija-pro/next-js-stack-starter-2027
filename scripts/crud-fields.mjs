// Fields of the CRUD generator: parses `price:float?` and renders the parts of the templates that
// depend on them.

const INT = 2_147_483_647;

/** `value(n, name)` is a literal for generated tests: unique per field, `n` tells an edit apart. */
const types = {
  string: {
    prisma: 'String',
    zod: 'z.string().trim().min(1).max(120)',
    input: 'maxLength={120}',
    value: (n, name) => `Demo ${name} ${n}`,
  },
  text: {
    prisma: 'String',
    zod: 'z.string().trim().min(1).max(5000)',
    input: 'maxLength={5000}',
    value: (n, name) => `Long ${name} ${n}`,
  },
  int: {
    prisma: 'Int',
    zod: `z.int().min(-${INT}).max(${INT})`,
    input: `type="number" step={1} min={-${INT}} max={${INT}}`,
    value: (n) => n,
  },
  float: {
    prisma: 'Float',
    zod: 'z.number()',
    input: 'type="number" step="any"',
    value: (n) => n + 0.5,
  },
  boolean: { prisma: 'Boolean', zod: 'z.boolean()', input: 'type="checkbox"', value: () => true },
  date: {
    prisma: 'DateTime',
    zod: 'z.iso.date().transform((value) => new Date(value))',
    input: 'type="date"',
    value: (n) => `2027-01-0${n}`,
  },
};

const french = {
  name: 'Nom',
  title: 'Titre',
  price: 'Prix',
  quantity: 'Quantité',
  active: 'Actif',
  notes: 'Notes',
  date: 'Date',
  dueAt: 'Échéance',
  address: 'Adresse',
  city: 'Ville',
  country: 'Pays',
  phone: 'Téléphone',
  color: 'Couleur',
  category: 'Catégorie',
};

// Columns of every generated model, form controls, and names unsafe on a plain object.
const reserved = new Set([
  'id',
  'userId',
  'user',
  'createdAt',
  'updatedAt',
  'delete',
  'constructor',
  'prototype',
  'hasOwnProperty',
  'toString',
  'valueOf',
]);

export const fieldTypes = Object.keys(types);

export function parseFields(args) {
  const fields = (args.length ? args : ['name:string']).map((arg) => {
    const match = /^([a-z][a-zA-Z0-9]{0,39}):([a-z]+)(\?)?$/.exec(arg);
    if (!match || !Object.hasOwn(types, match[2])) {
      throw new Error(
        `Invalid field "${arg}". Expected name:type, type: ${fieldTypes.join(', ')}.`,
      );
    }
    const [, name, type, mark] = match;
    if (reserved.has(name)) throw new Error(`Reserved field name: ${name}`);
    if (type === 'boolean' && mark) throw new Error(`A boolean cannot be optional: ${name}`);
    return { name, type, optional: Boolean(mark), ...types[type] };
  });
  const seen = new Set();
  for (const { name } of fields) {
    if (seen.has(name.toLowerCase())) throw new Error(`Duplicate field: ${name}`);
    seen.add(name.toLowerCase());
  }
  if (!fields.some(({ type, optional }) => type === 'string' && !optional)) {
    throw new Error('Add at least one required string field, such as name:string.');
  }
  return fields;
}

function label(name) {
  const words = name.replace(/([A-Z])/g, ' $1').toLowerCase();
  return words[0].toUpperCase() + words.slice(1);
}

function fromForm({ name, type, optional }) {
  const raw = `form.get('${name}')`;
  if (type === 'boolean') return `form.has('${name}')`;
  if (type === 'int' || type === 'float') {
    // Number('') is 0: an empty control must stay empty.
    return `${raw} ? Number(${raw}) : null`;
  }
  return optional ? `${raw} || null` : raw;
}

function control(field) {
  const { name, type, optional, input } = field;
  const id = `id={\`\${prefix}-${name}\`}`;
  const value =
    type === 'boolean'
      ? `defaultChecked={row?.${name}}`
      : type === 'date'
        ? `defaultValue={row?.${name}?.toISOString().slice(0, 10)}`
        : `defaultValue={row?.${name} ?? undefined}`;
  const required = optional || type === 'boolean' ? '' : 'required';
  const tag = type === 'text' ? 'Textarea' : type === 'boolean' ? 'input' : 'Input';
  return `<label htmlFor={\`\${prefix}-${name}\`}>{t.fields.${name}}
      <${tag} ${id} name="${name}" ${input} ${value} ${required} />
    </label>`;
}

function cell({ name, type }) {
  if (type === 'boolean') return `{row.${name} ? '✓' : '—'}`;
  if (type === 'date') {
    // Stored at midnight UTC: another zone could show the previous day.
    return `{row.${name}?.toLocaleDateString(locale, { timeZone: 'UTC' }) ?? '—'}`;
  }
  return `{row.${name} ?? '—'}`;
}

function fill({ name, type, value }, n) {
  const target = `form.getByLabel('${label(name)}', { exact: true })`;
  return type === 'boolean'
    ? `await ${target}.check();`
    : `await ${target}.fill('${value(n, name)}');`;
}

export function fieldTokens(fields) {
  const main = fields.find(({ type, optional }) => type === 'string' && !optional);
  const each = (render, separator = '\n') => fields.map(render).join(separator);
  const sample = Object.fromEntries(
    fields.map((field) => [field.name, field.value(1, field.name)]),
  );
  const search = fields.filter(({ type }) => type === 'string' || type === 'text');
  return {
    main: main.name,
    mainLabel: label(main.name),
    prismaFields: each(
      ({ name, prisma, type, optional }) =>
        `  ${name} ${prisma}${optional ? '?' : ''}${type === 'boolean' ? ' @default(false)' : ''}${type === 'date' ? ' @db.Date' : ''}`,
    ),
    zodFields: each(
      ({ name, zod, optional }) => `  ${name}: ${zod}${optional ? '.nullish()' : ''},`,
    ),
    searchFields: search.map(({ name }) => `{ ${name}: match }`).join(', '),
    formValues: each((field) => `    ${field.name}: ${fromForm(field)},`),
    controls: each(control),
    textareaImport: fields.some(({ type }) => type === 'text')
      ? "import { Textarea } from '@/components/ui/textarea';"
      : '',
    labelsEn: each(({ name }) => `${name}: '${label(name)}',`),
    labelsFr: each(({ name }) => `${name}: '${french[name] ?? label(name)}',`),
    headers: each(({ name }) => `<th className="p-2">{t.fields.${name}}</th>`),
    cells: each((field) => `<td className="p-2 break-words">${cell(field)}</td>`),
    columns: String(fields.length + 1),
    sample: JSON.stringify(sample),
    fillCreate: each((field) => `  ${fill(field, 1)}`),
    created: String(main.value(1, main.name)),
    updated: String(main.value(2, main.name)),
  };
}
