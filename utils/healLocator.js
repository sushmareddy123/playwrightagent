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

async function healLocator(page, candidates) {
  if (!page || typeof page.locator !== 'function') {
    throw new TypeError('healLocator requires a Playwright Page.');
  }
  if (!Array.isArray(candidates) || candidates.length === 0) {
    throw new TypeError('healLocator requires a non-empty array of locator candidates.');
  }

  for (const candidate of candidates) {
    if (!candidate || typeof candidate.type !== 'string' || !('value' in candidate)) {
      throw new TypeError('Each locator candidate must include a type and value.');
    }

    const locator = toLocator(page, candidate);
    if ((await locator.count()) !== 1 || !(await locator.isVisible())) {
      continue;
    }

    return {
      healed: true,
      candidate,
    };
  }

  return {
    healed: false,
    candidate: null,
    reason: 'No candidate matched exactly one visible element.',
  };
}

module.exports = { healLocator, toLocator };
