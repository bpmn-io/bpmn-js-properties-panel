import { expect } from 'chai';
import TestContainer from 'mocha-test-container-support';

import {
  act
} from '@testing-library/preact';

import {
  bootstrapPropertiesPanel,
  clickInput,
  inject,
  setEditorValue
} from 'test/TestHelper';

import {
  query as domQuery
} from 'min-dom';

import BpmnPropertiesPanel from 'src/render';
import CoreModule from 'bpmn-js/lib/core';
import ModelingModule from 'bpmn-js/lib/features/modeling';
import SelectionModule from 'diagram-js/lib/features/selection';
import ZeebePropertiesProvider from 'src/provider/zeebe';

import zeebeModdleExtensions from 'zeebe-bpmn-moddle/resources/zeebe.json';

import diagramXML from './EventConditionProps.bpmn';

import { is } from 'bpmn-js/lib/util/ModelUtil';

import { getConditionalFilter } from 'src/provider/zeebe/properties/EventConditionProps';
import { getConditionBody } from 'src/utils/ConditionUtil';
import { getConditionalEventDefinition } from 'src/utils/EventDefinitionUtil';


describe('provider/zeebe - EventConditionProps', function() {

  const testModules = [
    BpmnPropertiesPanel,
    CoreModule,
    ModelingModule,
    SelectionModule,
    ZeebePropertiesProvider
  ];

  const moddleExtensions = {
    zeebe: zeebeModdleExtensions
  };

  let container;

  beforeEach(function() {
    container = TestContainer.get(this);
  });

  beforeEach(bootstrapPropertiesPanel(diagramXML, {
    modules: testModules,
    moddleExtensions,
    debounceInput: false
  }));


  describe('bpmn:condition', function() {

    it('should display', inject(async function(elementRegistry, selection) {

      // given
      const element = elementRegistry.get('Event_1');

      // when
      await act(() => {
        selection.select(element);
      });

      const input = domQuery('[id=bio-properties-panel-condition]', container);

      // then
      expect(input).to.exist;
    }));


    it('should create', inject(async function(elementRegistry, selection) {

      // given
      const element = elementRegistry.get('Event_3');

      await act(() => {
        selection.select(element);
      });

      const input = domQuery('[data-entry-id="condition"] [role="textbox"]', container);

      // when
      await setEditorValue(input, 'myExpression');

      const conditionValue = getConditionBody(element);

      // then
      expect(conditionValue).to.exist;
      expect(conditionValue).to.equal('=myExpression');
    }));


    it('should update', inject(async function(elementRegistry, selection) {

      // given
      const element = elementRegistry.get('Event_1');

      await act(() => {
        selection.select(element);
      });

      const input = domQuery('[data-entry-id="condition"] [role="textbox"]', container);

      // when
      await setEditorValue(input, 'myExpression');

      const conditionValue = getConditionBody(element);

      // then
      expect(conditionValue).to.exist;
      expect(conditionValue).to.equal('=myExpression');
    }));


    it('should update on external change',
      inject(async function(elementRegistry, selection, commandStack) {

        // given
        const element = elementRegistry.get('Event_1');
        const originalValue = getConditionBody(element);

        await act(() => {
          selection.select(element);
        });

        const input = domQuery('[data-entry-id="condition"] [role="textbox"]', container);

        await setEditorValue(input, 'myExpression');

        // when
        await act(() => {
          commandStack.undo();
        });

        // then
        const conditionValue = getConditionBody(element);
        expect(conditionValue).to.eql(originalValue);
      })
    );

  });


  describe('zeebe:ConditionalFilter#variableEvents', function() {

    it('should display inside subprocess', inject(async function(elementRegistry, selection) {

      // given
      const element = elementRegistry.get('Event_2');

      // when
      await act(() => {
        selection.select(element);
      });

      const createCheckbox = domQuery('input[name=variableEvents-create]', container);
      const updateCheckbox = domQuery('input[name=variableEvents-update]', container);

      // then
      expect(createCheckbox).to.exist;
      expect(updateCheckbox).to.exist;
    }));


    it('should display for intermediate catch event', inject(async function(elementRegistry, selection) {

      // given
      const element = elementRegistry.get('Event_3');

      // when
      await act(() => {
        selection.select(element);
      });

      const createCheckbox = domQuery('input[name=variableEvents-create]', container);
      const updateCheckbox = domQuery('input[name=variableEvents-update]', container);

      // then
      expect(createCheckbox).to.exist;
      expect(updateCheckbox).to.exist;
    }));


    it('should display for boundary event', inject(async function(elementRegistry, selection) {

      // given
      const element = elementRegistry.get('Event_4');

      // when
      await act(() => {
        selection.select(element);
      });

      const createCheckbox = domQuery('input[name=variableEvents-create]', container);
      const updateCheckbox = domQuery('input[name=variableEvents-update]', container);

      // then
      expect(createCheckbox).to.exist;
      expect(updateCheckbox).to.exist;
    }));


    it('should not display on process start event', inject(async function(elementRegistry, selection) {

      // given
      const element = elementRegistry.get('Event_1');

      // when
      await act(() => {
        selection.select(element);
      });

      const createCheckbox = domQuery('input[name=variableEvents-create]', container);
      const updateCheckbox = domQuery('input[name=variableEvents-update]', container);

      // then
      expect(createCheckbox).not.to.exist;
      expect(updateCheckbox).not.to.exist;
    }));


    it('should update', inject(async function(elementRegistry, selection) {

      // given
      const element = elementRegistry.get('Event_2');

      await act(() => {
        selection.select(element);
      });

      // when
      const createCheckbox = domQuery('input[name=variableEvents-create]', container);
      const updateCheckbox = domQuery('input[name=variableEvents-update]', container);

      clickInput(createCheckbox);
      clickInput(updateCheckbox);

      // then
      const conditionalFilter = getConditionalFilter(element);
      expect(conditionalFilter.variableEvents).to.eql('create,update');
    }));


    it('should update on external change',
      inject(async function(elementRegistry, selection, commandStack) {

        // given
        const element = elementRegistry.get('Event_2');
        const originalValue = getConditionalFilter(element)?.variableEvents;

        await act(() => {
          selection.select(element);
        });

        const createCheckbox = domQuery('input[name=variableEvents-create]', container);

        clickInput(createCheckbox);

        // assume
        expect(getConditionalFilter(element).variableEvents).to.eql('create');

        // when
        await act(() => {
          commandStack.undo();
        });

        // then
        expect(getConditionalFilter(element)?.variableEvents).to.eql(originalValue);
      })
    );


    describe('should create bpmn:ExtensionElements', function() {

      let element, conditionalEventDefinition, extensionElements, conditionalFilter;

      beforeEach(inject(async function(elementRegistry, selection) {

        // given
        element = elementRegistry.get('Event_3');
        conditionalEventDefinition = getConditionalEventDefinition(element);

        // assume
        expect(conditionalEventDefinition.get('extensionElements')).not.to.exist;

        await act(() => {
          selection.select(element);
        });

        // when
        clickInput(domQuery('input[name=variableEvents-create]', container));

        extensionElements = conditionalEventDefinition.get('extensionElements');
        conditionalFilter = getConditionalFilter(element);
      }));


      it('<do>', function() {

        // then
        expectExtensionElementsCreated();
      });


      it('<undo>', inject(function(commandStack) {

        // when
        commandStack.undo();

        // then
        expect(conditionalEventDefinition.get('extensionElements')).not.to.exist;
      }));


      it('<redo>', inject(function(commandStack) {

        // when
        commandStack.undo();
        commandStack.redo();

        // then
        expectExtensionElementsCreated();
      }));


      function expectExtensionElementsCreated() {
        expect(conditionalEventDefinition.get('extensionElements')).to.equal(extensionElements);
        expect(extensionElements.$parent).to.equal(conditionalEventDefinition);

        expect(extensionElements.get('values')).to.eql([ conditionalFilter ]);
        expect(conditionalFilter.$parent).to.equal(extensionElements);
        expect(conditionalFilter.get('variableEvents')).to.eql('create');
      }

    });


    describe('should keep existing bpmn:ExtensionElements', function() {

      let element, conditionalEventDefinition, extensionElements, existingValue, conditionalFilter;

      beforeEach(inject(async function(elementRegistry, selection) {

        // given
        element = elementRegistry.get('Event_5');
        conditionalEventDefinition = getConditionalEventDefinition(element);
        extensionElements = conditionalEventDefinition.get('extensionElements');
        existingValue = extensionElements.get('values')[0];

        // assume
        expect(is(existingValue, 'zeebe:Properties')).to.be.true;
        expect(existingValue.$parent).to.equal(extensionElements);

        await act(() => {
          selection.select(element);
        });

        // when
        clickInput(domQuery('input[name=variableEvents-create]', container));

        conditionalFilter = getConditionalFilter(element);
      }));


      it('<do>', function() {

        // then
        expectConditionalFilterAdded();
      });


      it('<undo>', inject(function(commandStack) {

        // when
        commandStack.undo();

        // then
        expectExtensionElementsKept();

        expect(extensionElements.get('values')).to.eql([ existingValue ]);
      }));


      it('<redo>', inject(function(commandStack) {

        // when
        commandStack.undo();
        commandStack.redo();

        // then
        expectConditionalFilterAdded();
      }));


      function expectExtensionElementsKept() {
        const currentExtensionElements = conditionalEventDefinition.get('extensionElements');

        expect(currentExtensionElements).to.equal(extensionElements);
        expect(currentExtensionElements.$parent).to.equal(conditionalEventDefinition);

        expect(existingValue.$parent).to.equal(currentExtensionElements);
      }

      function expectConditionalFilterAdded() {
        expectExtensionElementsKept();

        expect(extensionElements.get('values')).to.eql([ existingValue, conditionalFilter ]);
        expect(conditionalFilter.$parent).to.equal(extensionElements);
        expect(conditionalFilter.get('variableEvents')).to.eql('create');
      }

    });

  });

});