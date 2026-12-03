function analyzeFailure({ error, locator, locatorCount } = {}) {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const normalizedMessage = message.toLowerCase();
  let category = 'unknown';
  let failureType = 'Unknown Failure';
  let suggestion = 'Inspect the error, page state, and locator before retrying.';

  if (/strict mode violation/.test(normalizedMessage)) {
    category = 'multiple-matches';
    failureType = 'Multiple Matches';
    suggestion = 'Make the locator more specific so it matches exactly one element.';
  } else if (/navigation|net::err|econn|connection/.test(normalizedMessage)) {
    category = 'navigation-or-network';
    failureType = 'Navigation or Network Failure';
    suggestion = 'Verify the destination URL and network availability before retrying.';
  } else if (/not visible|visibility/.test(normalizedMessage)) {
    category = 'element-not-visible';
    failureType = 'Element Not Visible';
    suggestion = 'Check whether the element is hidden, covered, or in a different page state.';
  } else if (/detached|not attached/.test(normalizedMessage)) {
    category = 'element-detached';
    failureType = 'Stale Locator';
    suggestion = 'Re-query the element after the page updates instead of reusing a stale reference.';
  } else if (
    (typeof locator === 'string' && locatorCount === 0) ||
    (typeof locator === 'string' && /timeout|timed out|no element|not found/.test(normalizedMessage))
  ) {
    category = 'locator-failure';
    failureType = 'Locator Failure';
    suggestion = 'Use the page inspection results to choose a unique, visible replacement locator.';
  } else if (/timeout|timed out/.test(normalizedMessage)) {
    category = 'timeout';
    failureType = 'Timeout';
    suggestion = 'Check whether the target becomes actionable within the expected time.';
  } else if (/no element|not found|failed to find|does not exist/.test(normalizedMessage)) {
    category = 'element-not-found';
    failureType = 'Element Not Found';
    suggestion = 'Inspect the current page and verify the element is present.';
  }

  return {
    category,
    failureType,
    message: message || 'No error message supplied.',
    failedLocator: typeof locator === 'string' ? locator : null,
    suggestion,
  };
}

module.exports = { analyzeFailure };
