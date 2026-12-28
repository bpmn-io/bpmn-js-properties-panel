import {
  PanelHeaderProvider
} from './PanelHeaderProvider';

{ /* Required to break up imports, see https://github.com/babel/babel/issues/15156 */ }

const HEADER_PROVIDER_METHODS = [
  'getDocumentationRef',
  'getElementLabel',
  'getElementIcon',
  'getTypeLabel'
];

/**
 * Resolve a custom panel header provider, falling back to the
 * default provider for any method the custom provider does not
 * implement.
 *
 * The custom provider may be given as an object implementing a
 * subset of the header provider methods, or as a factory that
 * receives the `translate` function and returns such an object:
 *
 * ```js
 * // object, overriding a single method
 * headerProvider: {
 *   getElementLabel: (element) => '...'
 * }
 *
 * // factory, with access to `translate`
 * headerProvider: (translate) => ({
 *   getTypeLabel: (element) => translate('...')
 * })
 * ```
 *
 * @param {Object|Function} [headerProvider]
 * @param {Function} translate
 *
 * @return {Object} a complete header provider
 */
export default function resolveHeaderProvider(headerProvider, translate) {

  const defaultProvider = PanelHeaderProvider(translate);

  if (!headerProvider) {
    return defaultProvider;
  }

  const customProvider = typeof headerProvider === 'function'
    ? headerProvider(translate)
    : headerProvider;

  if (!customProvider || typeof customProvider !== 'object') {
    return defaultProvider;
  }

  const resolvedProvider = { ...defaultProvider };

  HEADER_PROVIDER_METHODS.forEach((method) => {
    if (typeof customProvider[method] === 'function') {
      resolvedProvider[method] = customProvider[method].bind(customProvider);
    }
  });

  return resolvedProvider;
}
