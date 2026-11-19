import { expect } from 'chai';
import TestContainer from 'mocha-test-container-support';

import {
  act
} from '@testing-library/preact';

import {
  bootstrapPropertiesPanel,
  changeInput,
  clickInput,
  inject
} from 'test/TestHelper';

import {
  query as domQuery
} from 'min-dom';

import { getBusinessObject, is } from 'bpmn-js/lib/util/ModelUtil';

import BpmnPropertiesPanel from 'src/render';
import BpmnPropertiesProvider from 'src/provider/bpmn';
import CoreModule from 'bpmn-js/lib/core';
import ModelingModule from 'bpmn-js/lib/features/modeling';
import SelectionModule from 'diagram-js/lib/features/selection';
import ZeebePropertiesProvider from 'src/provider/zeebe';

import { getExtensionElementsList } from 'src/utils/ExtensionElementsUtil';

import zeebeModdleExtensions from 'zeebe-bpmn-moddle/resources/zeebe.json';

import diagramXML from './CaseProps.bpmn';
import collaborationDiagramXML from './CaseProps-collaboration.bpmn';


describe('provider/zeebe - CaseProps', function() {

  const testModules = [
    BpmnPropertiesPanel,
    BpmnPropertiesProvider,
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


  describe('process', function() {

    beforeEach(bootstrapPropertiesPanel(diagramXML, {
      modules: testModules,
      moddleExtensions,
      debounceInput: false
    }));


    it('should NOT display for task', inject(async function(elementRegistry, selection) {

      // given
      const task = elementRegistry.get('Task_1');

      // when
      await act(() => {
        selection.select(task);
      });

      // then
      expect(getCaseGroup(container)).not.to.exist;
    }));


    it('should display case entries', inject(async function(elementRegistry, selection) {

      // given
      const process = elementRegistry.get('Process_1');

      // when
      await act(() => {
        selection.select(process);
      });

      // then
      expect(getToggleInput('isCase', container).checked).to.be.true;
      expect(getInput('caseTitle', container).value).to.equal('loanTitle');
      expect(getInput('caseForm', container).value).to.equal('loan-case-details');
    }));


    it('should update title variable', inject(async function(elementRegistry, selection) {

      // given
      const process = elementRegistry.get('Process_1');

      await act(() => {
        selection.select(process);
      });

      // when
      changeInput(getInput('caseTitle', container), 'claimTitle');

      // then
      expect(getCase(process).get('title')).to.equal('claimTitle');
    }));


    it('should update case form ID', inject(async function(elementRegistry, selection) {

      // given
      const process = elementRegistry.get('Process_1');

      await act(() => {
        selection.select(process);
      });

      // when
      changeInput(getInput('caseForm', container), 'claim-case-details');

      // then
      expect(getCase(process).get('caseForm')).to.equal('claim-case-details');
    }));


    it('should remove case marker', inject(async function(elementRegistry, selection) {

      // given
      const process = elementRegistry.get('Process_1');

      await act(() => {
        selection.select(process);
      });

      // when
      await act(() => {
        clickInput(getToggleSlider('isCase', container));
      });

      // then
      expect(getCase(process)).not.to.exist;
      expect(getInput('caseTitle', container)).not.to.exist;
      expect(getInput('caseForm', container)).not.to.exist;
    }));


    it('should update on external change', inject(async function(elementRegistry, selection, commandStack) {

      // given
      const process = elementRegistry.get('Process_1');

      await act(() => {
        selection.select(process);
      });

      changeInput(getInput('caseTitle', container), 'claimTitle');

      // when
      await act(() => {
        commandStack.undo();
      });

      // then
      expect(getInput('caseTitle', container).value).to.equal('loanTitle');
    }));


    describe('stage', function() {

      it('should display for stage', inject(async function(elementRegistry, selection) {

        // given
        const subProcess = elementRegistry.get('Stage_1');

        // when
        await act(() => {
          selection.select(subProcess);
        });

        // then
        expect(getToggleInput('isStage', container).checked).to.be.true;
      }));


      [
        'SubProcess_1',
        'AdHocSubProcess_1',
        'InterruptingEventSubProcess_1'
      ].forEach(id => {

        it(`should add stage marker (${ id })`, inject(async function(elementRegistry, selection) {

          // given
          const subProcess = elementRegistry.get(id);

          await act(() => {
            selection.select(subProcess);
          });

          // assume
          expect(getToggleInput('isStage', container).checked).to.be.false;

          // when
          await act(() => {
            clickInput(getToggleSlider('isStage', container));
          });

          // then
          expect(getStage(subProcess)).to.exist;
        }));

      });


      it('should remove stage marker', inject(async function(elementRegistry, selection) {

        // given
        const subProcess = elementRegistry.get('Stage_1');

        await act(() => {
          selection.select(subProcess);
        });

        // when
        await act(() => {
          clickInput(getToggleSlider('isStage', container));
        });

        // then
        expect(getStage(subProcess)).not.to.exist;
      }));


      [
        'NestedSubProcess_1',
        'NonInterruptingEventSubProcess_1'
      ].forEach(id => {

        it(`should NOT display for sub-process that cannot be a stage (${ id })`, inject(
          async function(elementRegistry, selection) {

            // given
            const subProcess = elementRegistry.get(id);

            // when
            await act(() => {
              selection.select(subProcess);
            });

            // then
            expect(getCaseGroup(container)).not.to.exist;
          }
        ));

      });


      it('should display for nested stage, to remove it', inject(async function(elementRegistry, selection) {

        // given
        const subProcess = elementRegistry.get('NestedStage_1');

        // when
        await act(() => {
          selection.select(subProcess);
        });

        // then
        expect(getToggleInput('isStage', container).checked).to.be.true;
      }));

    });

  });


  describe('participant', function() {

    beforeEach(bootstrapPropertiesPanel(collaborationDiagramXML, {
      modules: testModules,
      moddleExtensions,
      debounceInput: false
    }));


    it('should add case marker', inject(async function(elementRegistry, selection) {

      // given
      const participant = elementRegistry.get('Participant_1');

      await act(() => {
        selection.select(participant);
      });

      // assume
      expect(getToggleInput('isCase', container).checked).to.be.false;
      expect(getInput('caseTitle', container)).not.to.exist;

      // when
      await act(() => {
        clickInput(getToggleSlider('isCase', container));
      });

      // then
      expect(getCase(participant)).to.exist;
      expect(getInput('caseTitle', container)).to.exist;
    }));


    it('should NOT display stage outside of case', inject(async function(elementRegistry, selection) {

      // given
      const subProcess = elementRegistry.get('SubProcess_1');

      // when
      await act(() => {
        selection.select(subProcess);
      });

      // then
      expect(getCaseGroup(container)).not.to.exist;
    }));


    it('should display stage once participant is a case', inject(async function(elementRegistry, selection) {

      // given
      const participant = elementRegistry.get('Participant_1');
      const subProcess = elementRegistry.get('SubProcess_1');

      await act(() => {
        selection.select(participant);
      });

      await act(() => {
        clickInput(getToggleSlider('isCase', container));
      });

      // when
      await act(() => {
        selection.select(subProcess);
      });

      // then
      expect(getToggleInput('isStage', container)).to.exist;
    }));

  });

});


// helper //////////////////

function getCaseGroup(container) {
  return domQuery('[data-group-id="group-case"]', container);
}

function getInput(id, container) {
  return domQuery(`input[name=${ id }]`, container);
}

function getToggleInput(id, container) {
  return domQuery(`#bio-properties-panel-${ id }`, container);
}

function getToggleSlider(id, container) {
  return domQuery(`[data-entry-id=${ id }] .bio-properties-panel-toggle-switch__slider`, container);
}

function getProcess(element) {
  const businessObject = getBusinessObject(element);

  return is(businessObject, 'bpmn:Participant') ? businessObject.get('processRef') : businessObject;
}

function getCase(element) {
  return getExtensionElementsList(getProcess(element), 'zeebe:Case')[ 0 ];
}

function getStage(element) {
  return getExtensionElementsList(getBusinessObject(element), 'zeebe:Stage')[ 0 ];
}
