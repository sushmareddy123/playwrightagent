function generateLocator({
  role,
  name,
  label,
  placeholder,
  testId,
  text,
  tag,
  attributes = {},
} = {}) {
  if (!attributes || typeof attributes !== 'object' || Array.isArray(attributes)) {
    throw new TypeError('attributes must be an object.');
  }

  const candidates = [];
  const seen = new Set();
  const add = (type, value) => {
    const key = `${type}:${JSON.stringify(value)}`;
    if (!seen.has(key)) {
      seen.add(key);
      candidates.push({ type, value });
    }
  };

  if (typeof testId === 'string' && testId.trim()) {
    add('testId', testId.trim());
  }
  if (typeof role === 'string' && role.trim() && typeof name === 'string' && name.trim()) {
    add('role', { role: role.trim(), name: name.trim() });
  }
  if (typeof label === 'string' && label.trim()) {
    add('label', label.trim());
  }
  if (typeof placeholder === 'string' && placeholder.trim()) {
    add('placeholder', placeholder.trim());
  }
  if (typeof text === 'string' && text.trim()) {
    add('text', text.trim());
  }

  const elementTag = typeof tag === 'string' && /^[a-z][a-z0-9-]*$/i.test(tag) ? tag : '*';
  for (const attributeName of ['id', 'name', 'aria-label', 'title']) {
    const value = attributes[attributeName];
    if (typeof value === 'string' && value.trim()) {
      const escapedValue = value.trim().replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      const selector =
        attributeName === 'id'
          ? `[id="${escapedValue}"]`
          : `${elementTag}[${attributeName}="${escapedValue}"]`;
      add('css', selector);
    }
  }

  if (candidates.length === 0) {
    throw new TypeError('Provide at least one usable element attribute or accessible name.');
  }

  return candidates;
}

function normalizeText(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function getTargetText(locator) {
  const idOrClass = locator.match(/^[#.([ ]*([\w-]+)/);
  const identifier = idOrClass ? idOrClass[1] : locator;
  const words = identifier
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .split(/\s+/)
    .filter((word) => !/^(btn|button|link|locator|element|field)$/.test(word.toLowerCase()));
  return words.join(' ').trim();
}

function quoteForLocator(value) {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

function formatCandidate(candidate) {
  const { type, value } = candidate;
  if (type === 'role') {
    return `getByRole(${quoteForLocator(value.role)}, { name: ${quoteForLocator(value.name)}, exact: true })`;
  }
  if (type === 'label') return `getByLabel(${quoteForLocator(value)}, { exact: true })`;
  if (type === 'placeholder') {
    return `getByPlaceholder(${quoteForLocator(value)}, { exact: true })`;
  }
  if (type === 'text') return `getByText(${quoteForLocator(value)}, { exact: true })`;
  if (type === 'testId') return `getByTestId(${quoteForLocator(value)})`;
  return value;
}

async function generateLocatorSuggestions(page, failedLocator, maxResults = 5) {
  if (!page || typeof page.locator !== 'function') {
    throw new TypeError('generateLocatorSuggestions requires a Playwright Page.');
  }
  if (typeof failedLocator !== 'string' || !failedLocator.trim()) {
    throw new TypeError('A failed locator is required.');
  }

  const targetText = getTargetText(failedLocator.trim());
  const normalizedTarget = normalizeText(targetText);
  if (!normalizedTarget) {
    return { targetText, suggestions: [] };
  }

  const elements = await page
    .locator('button, a[href], input, textarea, select, [role], [data-testid]')
    .evaluateAll((nodes) =>
      nodes.map((element) => {
        const style = window.getComputedStyle(element);
        const visible =
          element.getClientRects().length > 0 &&
          style.visibility !== 'hidden' &&
          style.display !== 'none' &&
          style.opacity !== '0';
        const labels = element.labels
          ? Array.from(element.labels, (label) => label.innerText).join(' ')
          : '';
        const text =
          element.getAttribute('aria-label') ||
          labels ||
          element.innerText ||
          element.value ||
          element.getAttribute('title') ||
          element.getAttribute('placeholder') ||
          '';
        const tag = element.tagName.toLowerCase();
        let role = element.getAttribute('role');
        if (!role && (tag === 'button' || tag === 'a')) role = tag === 'a' ? 'link' : 'button';
        if (!role && tag === 'input') {
          const type = (element.getAttribute('type') || 'text').toLowerCase();
          if (['button', 'submit', 'reset'].includes(type)) role = 'button';
          else if (type === 'checkbox') role = 'checkbox';
          else if (type === 'radio') role = 'radio';
          else role = 'textbox';
        }
        if (!role && tag === 'textarea') role = 'textbox';
        if (!role && tag === 'select') role = 'combobox';

        return {
          tag,
          role,
          text: String(text).replace(/\s+/g, ' ').trim(),
          testId: element.getAttribute('data-testid') || '',
          id: element.id || '',
          name: element.getAttribute('name') || '',
          ariaLabel: element.getAttribute('aria-label') || '',
          title: element.getAttribute('title') || '',
          placeholder: element.getAttribute('placeholder') || '',
          classes: Array.from(element.classList),
          visible,
        };
      }),
    );

  const matchedElements = elements.filter((element) => {
    if (!element.visible || !element.text) return false;
    const normalizedName = normalizeText(element.text);
    return normalizedName.includes(normalizedTarget);
  });

  const candidates = new Map();
  for (const element of matchedElements) {
    const rawCandidates = generateLocator({
      role: element.role,
      name: element.text,
      label: element.ariaLabel,
      placeholder: element.placeholder,
      testId: element.testId,
      text: element.text,
      tag: element.tag,
      attributes: {
        id: element.id,
        name: element.name,
        'aria-label': element.ariaLabel,
        title: element.title,
      },
    });

    if (element.role && element.text) {
      rawCandidates.unshift({
        type: 'role',
        value: { role: element.role, name: element.text },
      });
    }

    if (['button', 'a'].includes(element.tag) && element.text) {
      const escapedText = element.text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      rawCandidates.push({
        type: 'css',
        value: `${element.tag}:has-text("${escapedText}")`,
      });
    }

    for (const className of element.classes) {
      if (
        /^[A-Za-z_][A-Za-z0-9_-]*$/.test(className) &&
        !/_[A-Za-z0-9]{4,}$/.test(className)
      ) {
        rawCandidates.push({ type: 'css', value: `.${className}` });
      }
    }

    for (const candidate of rawCandidates) {
      const key = `${candidate.type}:${JSON.stringify(candidate.value)}`;
      if (candidates.has(key)) continue;

      const locator = toLocator(page, candidate);
      const matchCount = await locator.count();
      if (matchCount !== 1 || !(await locator.isVisible())) continue;

      const normalizedName = normalizeText(element.text);
      const nameMatch = normalizedName === normalizedTarget ? 0.12 : 0.08;
      const strategyScore =
        candidate.type === 'testId'
          ? 0.82
          : candidate.type === 'role'
            ? 0.78
            : candidate.type === 'label' || candidate.type === 'placeholder'
              ? 0.76
              : candidate.type === 'text'
                ? 0.7
                : candidate.value.startsWith(`${element.tag}:has-text`)
                  ? 0.65
                  : 0.58;
      const confidence = Math.min(0.99, strategyScore + nameMatch + 0.08 + 0.04);

      candidates.set(key, {
        locator: formatCandidate(candidate),
        candidate,
        confidence: Number(confidence.toFixed(2)),
        confidencePercent: Math.round(confidence * 100),
        matchCount,
        reason: `Name matched "${targetText}" and this locator identifies one visible element.`,
      });
    }
  }

  const suggestions = Array.from(candidates.values())
    .sort((left, right) => right.confidence - left.confidence)
    .slice(0, maxResults)
    .map((suggestion, index) => ({ rank: index + 1, ...suggestion }));

  return { targetText, suggestions };
}

function toLocator(page, candidate) {
  switch (candidate.type) {
    case 'testId':
      return page.getByTestId(candidate.value);
    case 'role':
      return page.getByRole(candidate.value.role, {
        name: candidate.value.name,
        exact: true,
      });
    case 'label':
      return page.getByLabel(candidate.value, { exact: true });
    case 'placeholder':
      return page.getByPlaceholder(candidate.value, { exact: true });
    case 'text':
      return page.getByText(candidate.value, { exact: true });
    case 'css':
      return page.locator(candidate.value);
    default:
      throw new TypeError(`Unsupported locator candidate type: ${candidate.type}`);
  }
}

module.exports = { generateLocator, generateLocatorSuggestions };
