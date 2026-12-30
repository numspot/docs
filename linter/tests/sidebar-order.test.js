// Guard: the sidebar ordering rules (decision D-019).
//
// Sidebar levels 0 and 1 are ordered at build time by
// src/components/sidebar-order.js: highlighted entries first, then
// alphabetical (within each visual group), with fixed relative pins —
// level-0 sections, and the level-1 children of pinned parents. This suite
// unit-tests that logic and validates the HIGHLIGHTED_SIDEBAR_ENTRIES,
// PINNED_LEVEL0_ORDER and PINNED_LEVEL1_ORDER keys against the real docs
// tree — a typo in a key would silently do nothing at build time.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const {
  sortSidebarEntries,
  injectSidebarLinks,
  EXTERNAL_SIDEBAR_LINKS,
  HIGHLIGHTED_SIDEBAR_ENTRIES,
  PINNED_LEVEL0_ORDER,
  PINNED_LEVEL1_ORDER,
} = require('../../src/components/sidebar-order.js');

const ROOT = path.join(__dirname, '..', '..');
const DOCS_DIR = path.join(ROOT, 'docs', 'docs');

// Fixtures mirroring the generator contract: categories carry no `source`
// (stripped by the default generator), so identity is re-derived from the
// docs' sourceDirName — an id's parent path (docs/<folder>/…).
const doc = (id, label) => ({ type: 'doc', id, label });
const cat = (label, className, children) => ({
  type: 'category',
  label,
  ...(className && { className }),
  items: children,
});
function docsOf(items) {
  const docs = [];
  const visit = (entries) => {
    for (const item of entries) {
      if (item.type === 'category') {
        visit(item.items);
      } else {
        docs.push({ id: item.id, sourceDirName: item.id.split('/').slice(0, -1).join('/') });
      }
    }
  };
  visit(items);
  return docs;
}

test('level 0: highlighted first, then alphabetical (A,B,C,D,E with B,E highlighted -> B,E,A,C,D)', () => {
  // Mapped on real tools-group entries: A=resources, B=support, C=faq,
  // D=glossary, E=terraform; highlights {support, terraform}.
  const items = [
    cat('Ressources', 'section-title resource', [doc('docs/resources/resources')]),
    cat('Support', 'section-title support', [doc('docs/support/general')]),
    cat('Foire aux questions', 'section-title faq', [doc('docs/faq/general')]),
    cat('Glossaire', 'section-title glossary', [doc('docs/glossary/general')]),
    cat('Terraform', 'section-title terraform', [doc('docs/terraform/quickstart')]),
  ];
  const result = sortSidebarEntries(items, docsOf(items), new Set(['support', 'terraform']));
  assert.deepStrictEqual(
    result.map((i) => i.label),
    ['Support', 'Terraform', 'Foire aux questions', 'Glossaire', 'Ressources'],
  );
});

test('level 1: highlighted child first, then alphabetical (compute/vms, compute/concept)', () => {
  const items = [
    cat('Compute', 'section-title compute', [
      cat('VM', undefined, [doc('docs/compute/vms/quickstart')]),
      cat('GPU', undefined, [doc('docs/compute/gpu/concept')]),
      doc('docs/compute/concept', 'Concepts'),
    ]),
  ];
  const result = sortSidebarEntries(
    items,
    docsOf(items),
    new Set(['compute/vms', 'compute/concept']),
  );
  assert.deepStrictEqual(
    result[0].items.map((i) => i.label ?? i.id),
    ['Concepts', 'VM', 'GPU'],
  );
});

test('managed-services: Concepts stays first, highlighted Kubernetes second', () => {
  const items = [
    cat('Services Managés', 'section-title managed-services', [
      cat('Kubernetes', undefined, [doc('docs/managed-services/kubernetes/concepts')]),
      doc('docs/managed-services/concepts', 'Concepts'),
      cat('PostgreSQL', undefined, [doc('docs/managed-services/postgresql/concepts')]),
    ]),
  ];
  const result = sortSidebarEntries(
    items,
    docsOf(items),
    new Set(['managed-services', 'managed-services/concepts', 'managed-services/kubernetes']),
  );
  assert.deepStrictEqual(
    result[0].items.map((i) => i.label ?? i.id),
    ['Concepts', 'Kubernetes', 'PostgreSQL'],
  );
});

test('visual groups stay contiguous and sort internally (no highlights)', () => {
  const items = [
    cat('Réseau', 'section-title network', [doc('docs/network/vpc/concepts')]),
    cat('Stockage', 'section-title storage', [doc('docs/storage/block-storage/concepts')]),
    cat('Compute', 'section-title compute', [doc('docs/compute/concept')]),
    cat('Connectivité', 'section-title connectivity', [doc('docs/connectivity/direct-link/concepts')]),
    doc('docs/changelog', 'Changelog'),
  ];
  const result = sortSidebarEntries(items, docsOf(items), new Set());
  assert.deepStrictEqual(
    result.map((i) => i.label),
    ['Changelog', 'Compute', 'Connectivité', 'Réseau', 'Stockage'],
  );
});

test('level 0: deprecated Networking pins directly above the multi-region Network section', () => {
  // Owner decision (2026-12-14): the deprecated mono-region Networking keeps
  // its place and the multi-region Network section sits directly under it.
  // Alphabetically "Network" < "Networking" (prefix), so the pair needs an
  // explicit pin. Fixture keys mirror the real docs folders.
  const items = [
    cat('Compute', 'section-title compute', [doc('docs/compute/concept')]),
    cat('Network', 'section-title network-v2', [doc('docs/network-v2/vpc/concepts')]),
    cat('Networking', 'section-title network', [doc('docs/network/vpc/concepts')]),
    cat('Stockage', 'section-title storage', [doc('docs/storage/block-storage/concepts')]),
  ];
  const result = sortSidebarEntries(items, docsOf(items), new Set());
  assert.deepStrictEqual(
    result.map((i) => i.label),
    ['Compute', 'Networking', 'Network', 'Stockage'],
  );
});

test('the level-0 pin does not leak into level-1 sorting (still alphabetical)', () => {
  // Guard: the pin only applies at level 0 (no parentKey). Nested entries
  // keep the default highlight + alphabetical ordering.
  const items = [
    cat('Compute', 'section-title compute', [
      cat('Network', undefined, [doc('docs/compute/network/concepts')]),
      cat('Networking', undefined, [doc('docs/compute/networking/concepts')]),
    ]),
  ];
  const result = sortSidebarEntries(items, docsOf(items), new Set());
  assert.deepStrictEqual(
    result[0].items.map((i) => i.label),
    ['Network', 'Networking'],
  );
});

test('network-v2 level 1: children pinned to the fixed reading order (no highlights)', () => {
  // User decision (2026-12-16): the multi-region Networking section is read
  // as a progression — About, Quickstart, then the resources. Fixture keys
  // mirror the real docs folders and pages. Route policies added on the
  // user decision of 2026-12-31: right after Route tables.
  const items = [
    cat('Networking (multi-region)', 'section-title network-v2', [
      cat('Subnets', undefined, [doc('docs/network-v2/subnets/concepts')]),
      doc('docs/network-v2/quickstart', 'Quickstart'),
      cat('VPC peerings', undefined, [doc('docs/network-v2/vpc-peerings/concepts')]),
      doc('docs/network-v2/concepts', 'About networking'),
      cat('Route tables', undefined, [doc('docs/network-v2/route-tables/concepts')]),
      cat('Route policies', undefined, [doc('docs/network-v2/route-policies/concepts')]),
      cat('VPC', undefined, [doc('docs/network-v2/vpc/concepts')]),
      cat('NAT gateways', undefined, [doc('docs/network-v2/nat-gateways/concepts')]),
    ]),
  ];
  const result = sortSidebarEntries(items, docsOf(items), new Set());
  assert.deepStrictEqual(
    result[0].items.map((i) => i.label),
    [
      'About networking',
      'Quickstart',
      'VPC',
      'Subnets',
      'Route tables',
      'Route policies',
      'NAT gateways',
      'VPC peerings',
    ],
  );
});

test('the network-v2 level-1 pin does not leak into other sections (still alphabetical)', () => {
  // Guard: the level-1 pin only applies to the parents listed in
  // PINNED_LEVEL1_ORDER. Every other section keeps highlight + alphabetical.
  const items = [
    cat('Compute', 'section-title compute', [
      cat('Network', undefined, [doc('docs/compute/network/concepts')]),
      cat('GPU', undefined, [doc('docs/compute/gpu/concepts')]),
    ]),
  ];
  const result = sortSidebarEntries(items, docsOf(items), new Set());
  assert.deepStrictEqual(
    result[0].items.map((i) => i.label),
    ['GPU', 'Network'],
  );
});

test('every pinned level-1 key resolves to a real docs entry in its parent (typo = silent no-op)', () => {
  const problems = [];
  for (const [parent, keys] of Object.entries(PINNED_LEVEL1_ORDER)) {
    const parentDir = path.join(DOCS_DIR, parent);
    if (!fs.existsSync(parentDir) || !fs.statSync(parentDir).isDirectory()) {
      problems.push(`${parent}: no folder docs/docs/${parent}/`);
      continue;
    }
    for (const key of keys) {
      const asDir =
        fs.existsSync(path.join(parentDir, key)) &&
        fs.statSync(path.join(parentDir, key)).isDirectory();
      const asPage = ['.md', '.mdx'].some((ext) =>
        fs.existsSync(path.join(parentDir, `${key}${ext}`)),
      );
      if (!asDir && !asPage) {
        problems.push(`${parent}/${key}: no folder or page in docs/docs/${parent}/`);
      }
    }
  }
  assert.deepStrictEqual(problems, [], `invalid pin keys:\n${problems.join('\n')}`);
});

test('every pinned level-0 key resolves to a real docs folder (typo = silent no-op)', () => {
  const problems = [];
  for (const key of PINNED_LEVEL0_ORDER) {
    const dir = path.join(DOCS_DIR, key);
    if (
      !fs.existsSync(dir) ||
      !fs.statSync(dir).isDirectory()
    ) {
      problems.push(`${key}: no folder docs/docs/${key}/`);
    }
  }
  assert.deepStrictEqual(problems, [], `invalid pin keys:\n${problems.join('\n')}`);
});

test('a category whose only child is its index link keeps its folder key (glossary)', () => {
  // On current main, the glossary is a category whose single index child was
  // converted to the category link (docs/glossary/index): its key must come
  // from the LINKED DOC's folder, not the id's last segment ("index").
  const slice = [
    {
      type: 'category',
      label: 'Glossaire',
      className: 'section-title glossary',
      link: { type: 'doc', id: 'docs/glossary/index' },
      items: [],
    },
    cat('Terraform', 'section-title terraform', [doc('docs/terraform/quickstart')]),
    cat('IAM', 'section-title iam', [doc('docs/iam/connection/first-connection')]),
  ];
  const docs = [
    { id: 'docs/glossary/index', sourceDirName: 'docs/glossary' },
    { id: 'docs/terraform/quickstart', sourceDirName: 'docs/terraform' },
    { id: 'docs/iam/connection/first-connection', sourceDirName: 'docs/iam' },
  ];
  const result = sortSidebarEntries(slice, docs, new Set(['terraform']));
  // glossary must land in the tools bucket (2nd), NOT in the ungrouped tail.
  assert.deepStrictEqual(
    result.map((i) => i.label),
    ['Terraform', 'Glossaire', 'IAM'],
  );
});

test('every highlight key resolves to a real docs entry (typo = silent no-op)', () => {
  const problems = [];
  for (const key of HIGHLIGHTED_SIDEBAR_ENTRIES) {
    const segments = key.split('/');
    let dir = DOCS_DIR;
    for (const [index, segment] of segments.entries()) {
      const isLast = index === segments.length - 1;
      const asDir =
        fs.existsSync(path.join(dir, segment)) &&
        fs.statSync(path.join(dir, segment)).isDirectory();
      const asPage = ['.md', '.mdx'].some((ext) =>
        fs.existsSync(path.join(dir, `${segment}${ext}`)),
      );
      if (isLast) {
        if (!asDir && !asPage) {
          problems.push(`${key}: "${segment}" matches no folder or page in ${dir.replace(`${ROOT}/`, '')}`);
        }
      } else if (!asDir) {
        problems.push(`${key}: "${segment}" is not a folder in ${dir.replace(`${ROOT}/`, '')}`);
        break;
      } else {
        dir = path.join(dir, segment);
      }
    }
  }
  assert.deepStrictEqual(problems, [], `invalid highlight keys:\n${problems.join('\n')}`);
});

test('external links are injected at level 0, right after their anchor', () => {
  // Real generator shape: doc items carry NO `label` (the sort keys on the
  // id segment) — the link must NOT take part in that sort; it is spliced
  // right after its anchor entry.
  const items = [
    cat('Support', 'section-title support', [doc('docs/support/general')]),
    cat('FAQ', 'section-title faq', [doc('docs/faq/general')]),
  ];
  const docs = [
    { id: 'docs/support/general', sourceDirName: 'docs/support' },
    { id: 'docs/faq/general', sourceDirName: 'docs/faq' },
  ];

  const en = structuredClone(items);
  injectSidebarLinks(en, docs, 'en');
  // Level 0: the link is spliced right below its anchor (Support), leaving
  // the sorted order of the other entries untouched — "Console demo" is a
  // standalone tool entry, not a sibling doc page.
  assert.deepStrictEqual(
    en.map((i) => i.label),
    ['Support', 'Console demo', 'FAQ'],
  );
  assert.deepStrictEqual(
    en[1],
    { type: 'link', label: 'Console demo', href: 'https://console-demo.eu-west-2.numspot.com/en/dashboard' },
  );
});

test('external link labels and hrefs are locale-aware', () => {
  const items = [
    cat('Support', 'section-title support', [doc('docs/support/general')]),
  ];
  const docs = [{ id: 'docs/support/general', sourceDirName: 'docs/support' }];
  injectSidebarLinks(items, docs, 'fr');

  assert.deepStrictEqual(
    items[1],
    {
      type: 'link',
      label: 'Démo console',
      href: 'https://console-demo.eu-west-2.numspot.com/fr/dashboard',
    },
  );
});

test('an unknown afterKey is skipped silently (no crash, no link)', () => {
  const items = [cat('Support', 'section-title support', [])];
  const docs = [{ id: 'docs/support/general', sourceDirName: 'docs/support' }];
  injectSidebarLinks(items, docs, 'en', [
    { afterKey: 'renamed-away', label: { default: 'X' }, href: { default: 'https://example.com' } },
  ]);
  assert.deepStrictEqual(items.map((i) => i.label), ['Support']);
});

test('every external link anchor resolves to a real docs entry (typo = silent no-op)', () => {
  // Same guard as HIGHLIGHTED_SIDEBAR_ENTRIES, walking every segment so a
  // typo at any depth fails loudly.
  for (const { afterKey } of EXTERNAL_SIDEBAR_LINKS) {
    const problems = [];
    const segments = afterKey.split('/');
    let dir = DOCS_DIR;
    for (const [index, segment] of segments.entries()) {
      const isLast = index === segments.length - 1;
      const asDir =
        fs.existsSync(path.join(dir, segment)) &&
        fs.statSync(path.join(dir, segment)).isDirectory();
      const asPage = ['.md', '.mdx'].some((ext) =>
        fs.existsSync(path.join(dir, `${segment}${ext}`)),
      );
      if (isLast) {
        if (!asDir && !asPage) {
          problems.push(`${afterKey}: "${segment}" matches no folder or page in ${dir.replace(`${ROOT}/`, '')}`);
        }
      } else if (!asDir) {
        problems.push(`${afterKey}: "${segment}" is not a folder in ${dir.replace(`${ROOT}/`, '')}`);
        break;
      } else {
        dir = path.join(dir, segment);
      }
    }
    assert.deepStrictEqual(problems, [], `invalid external link anchors:\n${problems.join('\n')}`);
  }
});
