import { expect } from 'chai';

import resolveHeaderProvider from '../../src/render/resolveHeaderProvider';


describe('resolveHeaderProvider', function() {

  const translate = (template) => template;

  const METHODS = [
    'getDocumentationRef',
    'getElementLabel',
    'getElementIcon',
    'getTypeLabel'
  ];


  it('should return the default provider without a custom provider', function() {

    // when
    const provider = resolveHeaderProvider(undefined, translate);

    // then
    METHODS.forEach((method) => {
      expect(provider[method]).to.be.a('function');
    });
  });


  it('should apply a custom provider object, falling back to defaults', function() {

    // given
    const element = {};

    // when
    const provider = resolveHeaderProvider({
      getElementLabel: (el) => el === element ? 'Custom label' : null
    }, translate);

    // then
    expect(provider.getElementLabel(element)).to.equal('Custom label');

    METHODS
      .filter((method) => method !== 'getElementLabel')
      .forEach((method) => {
        expect(provider[method]).to.be.a('function');
      });
  });


  it('should apply a custom provider factory with translate', function() {

    // given
    let receivedTranslate;

    // when
    const provider = resolveHeaderProvider((t) => {
      receivedTranslate = t;

      return {
        getTypeLabel: () => t('Custom type')
      };
    }, translate);

    // then
    expect(receivedTranslate).to.equal(translate);
    expect(provider.getTypeLabel({})).to.equal('Custom type');
    expect(provider.getElementLabel).to.be.a('function');
  });


  it('should fall back to defaults for an invalid custom provider', function() {

    // when
    const provider = resolveHeaderProvider(() => null, translate);

    // then
    METHODS.forEach((method) => {
      expect(provider[method]).to.be.a('function');
    });
  });

});
