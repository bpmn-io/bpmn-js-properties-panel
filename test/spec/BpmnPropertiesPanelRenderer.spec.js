import * as sinon from 'sinon';
import { expect } from 'chai';
import TestContainer from 'mocha-test-container-support';

import {
  act,
  cleanup,
  waitFor
} from '@testing-library/preact/pure';

import {
  clearBpmnJS,
  expectNoViolations,
  setBpmnJS,
  insertCoreStyles,
  insertBpmnStyles,
  withPropertiesPanel,
  enableLogging,
  getBpmnJS,
  changeInput
} from 'test/TestHelper';

import {
  createKeyEvent
} from 'test/util/KeyEvents';

import {
  query as domQuery,
  queryAll as domQueryAll,
  domify
} from 'min-dom';

import Modeler from 'bpmn-js/lib/Modeler';

import BpmnPropertiesPanel from 'src/render';

import BpmnPropertiesProvider from 'src/provider/bpmn';
import CamundaPropertiesProvider from 'src/provider/camunda-platform';
import ZeebePropertiesProvider from 'src/provider/zeebe';

import {
  CreateAppendAnythingModule
} from 'bpmn-js-create-append-anything';

import {
  ZeebeVariableResolverModule
} from '@bpmn-io/variable-resolver';

import CamundaBehaviorsModule from 'camunda-bpmn-js-behaviors/lib/camunda-platform';
import ZeebeBehaviorsModule from 'camunda-bpmn-js-behaviors/lib/camunda-cloud';

import CamundaModdle from 'camunda-bpmn-moddle/resources/camunda';

import ZeebeModdle from 'zeebe-bpmn-moddle/resources/zeebe.json';

import ExamplePropertiesProvider from './extension/ExamplePropertiesProvider';

import ZeebeTooltipProvider from 'src/contextProvider/zeebe/TooltipProvider';
import CamundaPlatformTooltipProvider from 'src/contextProvider/camunda-platform/TooltipProvider';

import { getExtensionElementsList } from 'src/utils/ExtensionElementsUtil';

import { getBusinessObject } from 'bpmn-js/lib/util/ModelUtil';

const singleStart = window.__env__ && window.__env__.SINGLE_START;

insertCoreStyles();
insertBpmnStyles();


describe('<BpmnPropertiesPanelRenderer>', function() {

  let modelerContainer;

  let propertiesContainer;

  afterEach(function() { return cleanup(); });

  /** @type {HTMLElement} */
  let container;

  beforeEach(function() {
    modelerContainer = document.createElement('div');
    modelerContainer.classList.add('modeler-container');

    propertiesContainer = document.createElement('div');
    propertiesContainer.classList.add('properties-container');

    container = TestContainer.get(this);

    container.appendChild(modelerContainer);
    container.appendChild(propertiesContainer);
  });

  async function createModeler(xml, options = {}, BpmnJS = Modeler) {
    const {
      shouldImport = true,
      additionalModules = [
        ZeebeBehaviorsModule,
        BpmnPropertiesPanel,
        BpmnPropertiesProvider,
        ZeebePropertiesProvider
      ],
      moddleExtensions = {
        zeebe: ZeebeModdle
      },
      description = {},
      tooltip = {},
      layout = {},
      feelLanguageContext
    } = options;

    clearBpmnJS();

    const modeler = new BpmnJS({
      container: modelerContainer,
      additionalModules,
      moddleExtensions,
      propertiesPanel: {
        parent: propertiesContainer,
        feelTooltipContainer: container,
        description,
        tooltip,
        layout,
        feelLanguageContext
      },
      ...options
    });

    enableLogging && enableLogging(modeler, !!singleStart);

    setBpmnJS(modeler);

    if (!shouldImport) {
      return { modeler };
    }

    try {
      const result = await modeler.importXML(xml);

      return { error: null, warnings: result.warnings, modeler: modeler };
    } catch (err) {
      return { error: err, warnings: err.warnings, modeler: modeler };
    }
  }


  (singleStart === 'cloud' ? it.only : it)('should import simple process (cloud)', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    // when
    const result = await createModeler(
      diagramXml,
      {
        additionalModules: [
          ZeebeBehaviorsModule,
          BpmnPropertiesPanel,
          BpmnPropertiesProvider,
          ZeebePropertiesProvider,
          CreateAppendAnythingModule,
          ZeebeVariableResolverModule
        ],
        moddleExtensions: {
          zeebe: ZeebeModdle
        },
        tooltip: ZeebeTooltipProvider,
        feelLanguageContext: {
          engines: {
            camunda: '8.7'
          }
        }
      }
    );

    // then
    expect(result.error).not.to.exist;
  });


  (singleStart === 'platform' ? it.only : it)('should import simple process (platform)', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    // when
    const result = await createModeler(
      diagramXml,
      {
        additionalModules: [
          CamundaBehaviorsModule,
          BpmnPropertiesPanel,
          BpmnPropertiesProvider,
          CamundaPropertiesProvider,
          CreateAppendAnythingModule
        ],
        moddleExtensions: {
          camunda: CamundaModdle
        },
        tooltip: CamundaPlatformTooltipProvider
      }
    );

    // then
    expect(result.error).not.to.exist;
  });


  (singleStart === 'bpmn' ? it.only : it)('should import simple process (bpmn)', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    // when
    const result = await createModeler(
      diagramXml,
      {
        additionalModules: [
          CamundaBehaviorsModule,
          BpmnPropertiesPanel,
          BpmnPropertiesProvider,
          CreateAppendAnythingModule
        ]
      }
    );

    // then
    expect(result.error).not.to.exist;
  });


  it('should attach on diagram.init', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    // when
    await createModeler(diagramXml);

    // then
    expect(domQuery('.bio-properties-panel-container', propertiesContainer)).to.exist;
  });


  it('should detach on diagram.destroy', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    const { modeler } = await createModeler(diagramXml);

    const eventBus = modeler.get('eventBus');

    // when
    eventBus.fire('diagram.destroy');

    // then
    expect(domQuery('.bio-properties-panel-container', propertiesContainer)).to.not.exist;
  });


  describe('keyboard bindings (undo/redo)', function() {

    it('should NOT bind with keyboard binding deactivated', async function() {
      const diagramXml = require('test/fixtures/simple.bpmn');

      const { modeler } = await createModeler(diagramXml, {
        keyboard: {
          bind: false
        }
      });

      modeler.invoke(function(eventBus, elementRegistry, modeling) {

        // given
        modeling.updateLabel(elementRegistry.get('Task_1'), 'FOOBAR');

        const executeSpy = sinon.spy();
        const undoSpy = sinon.spy();

        eventBus.on('commandStack.execute', executeSpy);
        eventBus.on('commandStack.reverted', undoSpy);

        const panelParent = domQuery('.bio-properties-panel-container', propertiesContainer);

        // when
        panelParent.dispatchEvent(createKeyEvent('z', {
          ctrlKey: true
        }));

        // then
        // undo got executed
        expect(undoSpy).not.to.have.been.called;

        // but when
        panelParent.dispatchEvent(createKeyEvent('y', {
          ctrlKey: true
        }));

        // then
        // redo got executed
        expect(executeSpy).not.to.have.been.called;
      });

    });

  });


  it('should render on root.added', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    // when
    await createModeler(diagramXml);

    // then
    expect(domQuery('.bio-properties-panel', propertiesContainer)).to.exist;
  });


  it('should update FEEL language context', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    const { modeler } = await createModeler(diagramXml);

    const propertiesPanel = modeler.get('propertiesPanel');

    sinon.spy(propertiesPanel, '_render');

    const feelLanguageContext = {
      engines: {
        camunda: '8.8'
      }
    };

    // when
    propertiesPanel.setFeelLanguageContext(feelLanguageContext);

    // then
    expect(propertiesPanel._feelLanguageContext).to.equal(feelLanguageContext);
    expect(propertiesPanel._render).to.have.been.calledOnce;
  });


  it('should allow providing custom entries', async function() {

    // given
    const diagramXml = require('test/fixtures/service-task.bpmn');

    const modules = [
      ZeebeBehaviorsModule,
      BpmnPropertiesPanel,
      BpmnPropertiesProvider,
      ZeebePropertiesProvider,
      ExamplePropertiesProvider
    ];

    // when
    await createModeler(diagramXml, {
      additionalModules: modules
    });

    // then
    expect(getGroup(propertiesContainer, 'foo-group')).to.exist;
  });


  it('should ignore implicit root', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    // when
    const { modeler } = await createModeler(diagramXml, {
      shouldImport: false,
      propertiesPanel: {}
    });

    const canvas = modeler.get('canvas');
    const rootElement = canvas.getRootElement();

    // assume
    expect(rootElement.isImplicit).to.be.true;

    // when
    const propertiesPanel = modeler.get('propertiesPanel');
    propertiesPanel.attachTo(propertiesContainer);
    propertiesPanel._render(rootElement);

    // then
    expect(domQuery('.bio-properties-panel', propertiesContainer)).to.not.exist;
  });


  it('should recover after failed import', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    let modeler;
    await act(async () => {
      const result = await createModeler(diagramXml);
      modeler = result.modeler;
    });

    // an ID with whitespace cannot be referenced: the import fails
    const invalidXml = diagramXml.replaceAll('Process_1', 'Process 1');

    const importError = await modeler.importXML(invalidXml).then(() => null, error => error);

    // assume
    expect(importError).to.exist;

    // when
    const { warnings } = await modeler.importXML(diagramXml);

    // then
    expect(warnings).to.be.empty;
    expect(domQuery('.bio-properties-panel', propertiesContainer)).to.exist;
  });


  it('should show element selected right after import', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    const { modeler } = await createModeler(diagramXml);

    const elementRegistry = modeler.get('elementRegistry'),
          selection = modeler.get('selection');

    // when
    await act(() => selection.select(elementRegistry.get('StartEvent_1')));

    // then
    expect(getHeaderName(propertiesContainer)).to.eql('start');
  });


  it('should fall back to default header provider', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    const { modeler } = await createModeler(diagramXml);

    const elementRegistry = modeler.get('elementRegistry'),
          selection = modeler.get('selection');

    // when
    await act(() => selection.select(elementRegistry.get('StartEvent_1')));

    // then
    expect(getHeaderName(propertiesContainer)).to.eql('start');
  });


  it('should use custom header provider from injector', async function() {

    // given
    const diagramXml = require('test/fixtures/simple.bpmn');

    const { modeler } = await createModeler(diagramXml, {
      additionalModules: [
        ZeebeBehaviorsModule,
        BpmnPropertiesPanel,
        BpmnPropertiesProvider,
        ZeebePropertiesProvider,
        CustomHeaderProviderModule
      ]
    });

    const elementRegistry = modeler.get('elementRegistry'),
          selection = modeler.get('selection');

    // when
    await act(() => selection.select(elementRegistry.get('StartEvent_1')));

    // then
    expect(getHeaderName(propertiesContainer)).to.eql('custom:StartEvent_1');
  });


  describe('update', function() {

    const diagramXml = require('test/fixtures/simple.bpmn');

    let modeler, elementRegistry, eventBus, selection, updateSpy;

    beforeEach(async function() {
      await act(async () => {
        ({ modeler } = await createModeler(diagramXml));
      });

      elementRegistry = modeler.get('elementRegistry');
      eventBus = modeler.get('eventBus');
      selection = modeler.get('selection');

      updateSpy = sinon.spy();

      eventBus.on('propertiesPanel.updated', updateSpy);
    });


    it('should update on selection change', function() {

      // given
      const startEvent = elementRegistry.get('StartEvent_1');

      // when
      selection.select(startEvent);

      // then
      expect(updateSpy).to.have.been.calledOnceWith(sinon.match({ element: startEvent }));
    });


    it('should update on selection change - multiple', function() {

      // given
      const elements = [
        elementRegistry.get('StartEvent_1'),
        elementRegistry.get('Task_1')
      ];

      // when
      selection.select(elements);

      // then
      expect(updateSpy).to.have.been.calledOnceWith(sinon.match({ element: elements }));
    });


    it('should update on selection change - label', function() {

      // given
      const startEvent = elementRegistry.get('StartEvent_1');

      // when
      selection.select(startEvent.label);

      // then
      expect(updateSpy).to.have.been.calledOnceWith(sinon.match({ element: startEvent }));
    });


    it('should update on selection change - deselect', function() {

      // given
      selection.select(elementRegistry.get('StartEvent_1'));

      updateSpy.resetHistory();

      // when
      selection.select(null);

      // then
      expect(updateSpy).to.have.been.calledOnceWith(sinon.match({
        element: modeler.get('canvas').getRootElement()
      }));
    });


    it('should update on element change', function() {

      // given
      const startEvent = elementRegistry.get('StartEvent_1');

      selection.select(startEvent);

      updateSpy.resetHistory();

      // when
      modeler.get('modeling').updateProperties(startEvent, { name: 'foo' });

      // then
      expect(updateSpy).to.have.been.calledOnceWith(sinon.match({ element: startEvent }));
    });


    it('should NOT update on removed element change', function() {

      // given
      const startEvent = elementRegistry.get('StartEvent_1');

      selection.select(startEvent);

      sinon.stub(elementRegistry, 'get').returns(undefined);

      updateSpy.resetHistory();

      // when
      eventBus.fire('elements.changed', { elements: [ startEvent ] });

      // then
      expect(updateSpy).not.to.have.been.called;
    });


    it('should update on import done', function() {

      // given
      selection.select(elementRegistry.get('StartEvent_1'));

      updateSpy.resetHistory();

      // when
      eventBus.fire('import.done');

      // then
      expect(updateSpy).to.have.been.calledOnceWith(sinon.match({
        element: modeler.get('canvas').getRootElement()
      }));
    });


    [
      'propertiesPanel.providersChanged',
      'elementTemplates.changed'
    ].forEach(function(event) {

      it(`should keep selection on <${ event }> fired right after selection change`, async function() {

        // when
        await act(() => {
          selection.select(elementRegistry.get('StartEvent_1'));

          eventBus.fire(event);
        });

        // then
        expect(getHeaderName(propertiesContainer)).to.eql('start');
      });

    });


    it('should keep selection on <root.added>', async function() {

      // given
      const canvas = modeler.get('canvas'),
            elementFactory = modeler.get('elementFactory');

      await act(() => selection.select(elementRegistry.get('StartEvent_1')));

      const subProcess = elementFactory.createShape({
        type: 'bpmn:SubProcess',
        isExpanded: false
      });

      // when
      await act(() => {
        modeler.get('modeling').createShape(subProcess, { x: 500, y: 300 }, canvas.getRootElement());
      });

      // then
      expect(getHeaderName(propertiesContainer)).to.eql('start');
    });


    it('should keep selection on FEEL language context change', async function() {

      // given
      await act(() => selection.select(elementRegistry.get('StartEvent_1')));

      // when
      modeler.get('propertiesPanel').setFeelLanguageContext({
        engines: {
          camunda: '8.8'
        }
      });

      // then
      expect(getHeaderName(propertiesContainer)).to.eql('start');
    });


    it('should render provider registered after import', async function() {

      // given
      await act(() => selection.select(elementRegistry.get('StartEvent_1')));

      // when
      await act(() => {
        new LateInitProvider(modeler.get('propertiesPanel'));
      });

      // then
      expect(getGroup(propertiesContainer, 'late-init')).to.exist;
    });


    it('should render once <elementTemplates.changed> is handled', async function() {

      // given
      let label = 'old';

      modeler.get('propertiesPanel').registerProvider({
        getGroups: () => (groups) => [
          ...groups,
          createGroup('templates', label)
        ]
      });

      eventBus.on('elementTemplates.changed', () => {
        label = 'new';
      });

      // when
      await act(() => eventBus.fire('elementTemplates.changed'));

      // then
      expect(getGroupLabel(propertiesContainer, 'templates')).to.eql('new');
    });


    it('should NOT update after destroy', function() {

      // given
      modeler.get('propertiesPanel')._destroy();

      // when
      selection.select(elementRegistry.get('StartEvent_1'));

      // then
      expect(updateSpy).not.to.have.been.called;
      expect(domQuery('.bio-properties-panel', propertiesContainer)).not.to.exist;
    });


    it('should apply layout', async function() {

      // given
      const layout = {
        open: true,
        groups: {
          general: {
            open: false
          }
        }
      };

      const layoutChangedSpy = sinon.spy();

      eventBus.on('propertiesPanel.layoutChanged', layoutChangedSpy);

      // when
      await act(() => modeler.get('propertiesPanel').setLayout(layout));

      // then
      expect(layoutChangedSpy).to.have.been.calledWith(sinon.match({ layout: sinon.match(layout) }));
    });

  });


  describe('providers', function() {

    const diagramXML = require('test/fixtures/simple.bpmn');

    function inject(fn) {

      return async function() {
        const {
          modeler
        } = await createModeler(diagramXML, {
          additionalModules: [
            BpmnPropertiesPanel,
            BpmnPropertiesProvider
          ]
        });

        await modeler.invoke(fn);
      };
    }


    it('should ignore incompatible provider', inject(function(propertiesPanel) {

      // assume
      expect(propertiesPanel._getProviders()).to.have.length(1);

      // given
      const incompatibleProvider = {
        getTabs: function() {
          return [];
        }
      };

      // when
      propertiesPanel.registerProvider(incompatibleProvider);

      // then
      // incompatible provider was not added
      expect(propertiesPanel._getProviders()).to.have.length(1);
    }));

  });


  describe('#getEntryId', function() {

    const diagramXML = require('test/fixtures/simple.bpmn');

    function inject(fn) {

      return async function() {
        const {
          modeler
        } = await createModeler(diagramXML, {
          additionalModules: [
            BpmnPropertiesPanel,
            BpmnPropertiesProvider
          ]
        });

        await modeler.invoke(fn);
      };
    }

    const noopGetGroups = () => (groups) => groups;


    it('should return null when no provider answers', inject(function(propertiesPanel, elementRegistry) {

      // given
      const element = elementRegistry.get('StartEvent_1');

      // when
      const entryId = propertiesPanel.getEntryId(element, [ 'foo' ]);

      // then
      expect(entryId).to.be.null;
    }));


    it('should skip providers without #getEntryId', inject(function(propertiesPanel, elementRegistry) {

      // given
      const element = elementRegistry.get('StartEvent_1');

      propertiesPanel.registerProvider(2000, {
        getGroups: noopGetGroups
      });

      // when
      const entryId = propertiesPanel.getEntryId(element, [ 'foo' ]);

      // then
      expect(entryId).to.be.null;
    }));


    it('should ask providers in reverse render order', inject(function(propertiesPanel, elementRegistry) {

      // given
      const element = elementRegistry.get('StartEvent_1');

      // registered at DEFAULT_PRIORITY, renders first
      propertiesPanel.registerProvider(1000, {
        getGroups: noopGetGroups,
        getEntryId: () => 'early-provider-entry'
      });

      // registered at LOW_PRIORITY, renders last (i.e. overrides)
      propertiesPanel.registerProvider(500, {
        getGroups: noopGetGroups,
        getEntryId: () => 'late-provider-entry'
      });

      // when
      const entryId = propertiesPanel.getEntryId(element, [ 'foo' ]);

      // then
      expect(entryId).to.eql('late-provider-entry');
    }));


    it('should fall back to an earlier provider when a later one returns a falsy value', inject(
      function(propertiesPanel, elementRegistry) {

        // given
        const element = elementRegistry.get('StartEvent_1');

        propertiesPanel.registerProvider(1000, {
          getGroups: noopGetGroups,
          getEntryId: () => 'early-provider-entry'
        });

        propertiesPanel.registerProvider(500, {
          getGroups: noopGetGroups,
          getEntryId: () => null
        });

        // when
        const entryId = propertiesPanel.getEntryId(element, [ 'foo' ]);

        // then
        expect(entryId).to.eql('early-provider-entry');
      }
    ));

  });


  describe('integration', function() {

    it('should ensure creating + importing -> attaching works', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      // when
      const { modeler } = await createModeler(diagramXml, {
        propertiesPanel: {}
      });

      // assume
      expect(domQuery('.bio-properties-panel', propertiesContainer)).to.not.exist;

      // and when
      const propertiesPanel = modeler.get('propertiesPanel');
      propertiesPanel.attachTo(propertiesContainer);

      // then
      expect(domQuery('.bio-properties-panel', propertiesContainer)).to.exist;
    });


    it('should ensure creating + attaching -> importing works', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      // when
      const { modeler } = await createModeler(null, {
        shouldImport: false,
        propertiesPanel: {
          parent: propertiesContainer
        }
      });

      // assume
      expect(domQuery('.bio-properties-panel', propertiesContainer)).to.not.exist;

      // and when
      await modeler.importXML(diagramXml);

      // then
      expect(domQuery('.bio-properties-panel', propertiesContainer)).to.exist;
    });


    it('should ensure creating -> no import -> attaching -> import works', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      const { modeler } = await createModeler(null, {
        shouldImport: false,
        propertiesPanel: {}
      });

      const propertiesPanel = modeler.get('propertiesPanel');

      // when
      propertiesPanel.attachTo(propertiesContainer);

      // assume
      expect(domQuery('.bio-properties-panel', propertiesContainer)).to.not.exist;

      // and when
      await modeler.importXML(diagramXml);

      // then
      expect(domQuery('.bio-properties-panel', propertiesContainer)).to.exist;
    });


    it('should keep state during detach and attach', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      let modeler;
      await act(async () => {
        const result = await createModeler(diagramXml);
        modeler = result.modeler;
      });

      const elementRegistry = modeler.get('elementRegistry');
      const selection = modeler.get('selection');
      const propertiesPanel = modeler.get('propertiesPanel');

      await act(() => selection.select(elementRegistry.get('StartEvent_1')));

      // assume
      expect(getHeaderName(propertiesContainer)).to.eql('start');

      // when
      propertiesPanel.detach();
      propertiesPanel.attachTo(propertiesContainer);

      // then
      expect(getHeaderName(propertiesContainer)).to.eql('start');
    });


    describe('input', function() {

      let modeler;
      const diagramXml = require('test/fixtures/integration.bpmn');

      beforeEach(function() {
        return act(async () => {
          ({ modeler } = await createModeler(diagramXml, {
            propertiesPanel: {
              parent: propertiesContainer,
              layout: {
                groups: {
                  'general': { open: true },
                  'taskDefinition': { open: true },
                  'link': { open: true }
                }
              }
            }
          }));
        });
      });


      describe('feel (optional)', function() {

        const OPTIONAL_FEEL_SELECTOR = '[name=taskDefinitionType]';

        it('should trim value', async function() {

          // given
          const elementRegistry = modeler.get('elementRegistry'),
                selection = modeler.get('selection'),
                serviceTask = elementRegistry.get('ServiceTask_1');
          await act(() => {
            selection.select(serviceTask);
          });

          // when
          const input = domQuery(OPTIONAL_FEEL_SELECTOR, container);
          input.focus();
          changeInput(input, '    bar    ');
          input.blur();

          // then
          await waitFor(() => {
            expect(getTaskDefinition(serviceTask).get('type')).to.eql('bar');
          });
        });


        it('should not propagate input to other element', async function() {

          // given
          const elementRegistry = modeler.get('elementRegistry'),
                selection = modeler.get('selection'),
                serviceTask = elementRegistry.get('ServiceTask_1'),
                anotherServiceTask = elementRegistry.get('ServiceTask_2');
          const originalValueOfAnotherServiceTask = getTaskDefinition(anotherServiceTask).get('type');
          await act(() => {
            selection.select(serviceTask);
          });

          // when
          const input = domQuery(OPTIONAL_FEEL_SELECTOR, container);
          input.focus();
          changeInput(input, 'newValue');
          input.blur();

          await act(() => {
            selection.select(anotherServiceTask);
          });

          // and when
          const input2 = domQuery(OPTIONAL_FEEL_SELECTOR, container);
          input2.focus();

          // then
          expect(input2.value).to.eql(originalValueOfAnotherServiceTask);
          expect(getTaskDefinition(anotherServiceTask).get('type')).to.eql(originalValueOfAnotherServiceTask);
        });

      });


      describe('text area', function() {

        const TEXT_AREA_SELECTOR = '[name=name]';

        it('should trim value', async function() {

          // given
          const elementRegistry = modeler.get('elementRegistry'),
                selection = modeler.get('selection'),
                serviceTask = elementRegistry.get('ServiceTask_1');
          await act(() => {
            selection.select(serviceTask);
          });

          // when
          const input = domQuery(TEXT_AREA_SELECTOR, container);
          input.focus();
          changeInput(input, '    bar    ');
          input.blur();

          // then
          await waitFor(() => {
            expect(getName(serviceTask)).to.eql('bar');
          });
        });


        it('should not propagate input to other element', async function() {

          // given
          const elementRegistry = modeler.get('elementRegistry'),
                selection = modeler.get('selection'),
                serviceTask = elementRegistry.get('ServiceTask_1'),
                anotherServiceTask = elementRegistry.get('ServiceTask_2');
          const originalValueOfAnotherServiceTask = getName(anotherServiceTask);
          await act(() => {
            selection.select(serviceTask);
          });

          // when
          const input = domQuery(TEXT_AREA_SELECTOR, container);
          input.focus();
          changeInput(input, 'newValue');
          input.blur();

          await act(() => {
            selection.select(anotherServiceTask);
          });

          // and when
          const input2 = domQuery(TEXT_AREA_SELECTOR, container);
          input2.focus();

          // then
          expect(input2.value).to.eql(originalValueOfAnotherServiceTask);
          expect(getName(anotherServiceTask)).to.eql(originalValueOfAnotherServiceTask);
        });

      });


      describe('text field', function() {

        const TEXT_FIELD_SELECTOR = '[name=linkName]';

        it('should trim value', async function() {

          // given
          const elementRegistry = modeler.get('elementRegistry'),
                selection = modeler.get('selection'),
                linkEvent = elementRegistry.get('LinkEvent_1');
          await act(() => {
            selection.select(linkEvent);
          });

          // when
          const input = domQuery(TEXT_FIELD_SELECTOR, container);
          input.focus();
          changeInput(input, '    bar    ');
          input.blur();

          // then
          await waitFor(() => {
            expect(getLinkName(linkEvent)).to.eql('bar');
          });
        });


        it('should not propagate input to other element', async function() {

          // given
          const elementRegistry = modeler.get('elementRegistry'),
                selection = modeler.get('selection'),
                linkEvent = elementRegistry.get('LinkEvent_1'),
                anotherLinkName = elementRegistry.get('LinkEvent_2');
          const originalValueOfAnotherLinkEvent = getLinkName(anotherLinkName);
          await act(() => {
            selection.select(linkEvent);
          });

          // when
          const input = domQuery(TEXT_FIELD_SELECTOR, container);
          input.focus();
          changeInput(input, 'newValue');
          input.blur();

          await act(() => {
            selection.select(anotherLinkName);
          });

          // and when
          const input2 = domQuery(TEXT_FIELD_SELECTOR, container);
          input2.focus();

          // then
          expect(input2.value).to.eql(originalValueOfAnotherLinkEvent);
          expect(getLinkName(anotherLinkName)).to.eql(originalValueOfAnotherLinkEvent);
        });

      });

    });


    withPropertiesPanel('>=3.56.0')('should show diagnostic', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      let modeler;

      await act(async () => {
        const result = await createModeler(diagramXml);

        modeler = result.modeler;
      });

      const eventBus = modeler.get('eventBus');
      const elementRegistry = modeler.get('elementRegistry');
      const selection = modeler.get('selection');

      await act(() => {
        selection.select(elementRegistry.get('StartEvent_1'));

        eventBus.fire('propertiesPanel.setDiagnostics', {
          diagnostics: {
            name: [ { severity: 'error', message: 'foo' } ]
          }
        });
      });

      // then
      const error = domQuery('div[data-entry-id="name"] .bio-properties-panel-error', propertiesContainer);

      expect(error).to.exist;
      expect(error.textContent).to.equal('foo');
    });


    withPropertiesPanel('>=0.16')('should show error (legacy errors)', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      let modeler;

      await act(async () => {
        const result = await createModeler(diagramXml);

        modeler = result.modeler;
      });

      const eventBus = modeler.get('eventBus');
      const elementRegistry = modeler.get('elementRegistry');
      const selection = modeler.get('selection');

      await act(() => {
        selection.select(elementRegistry.get('StartEvent_1'));

        eventBus.fire('propertiesPanel.setErrors', {
          errors: {
            name: 'foo'
          }
        });
      });

      // then
      const error = domQuery('div[data-entry-id="name"] .bio-properties-panel-error', propertiesContainer);

      expect(error).to.exist;
      expect(error.textContent).to.equal('foo');
    });


    it('should resolve a moddle path to an entry rendered in the DOM', async function() {

      // given
      const diagramXml = require('test/spec/provider/zeebe/InputProps.bpmn');

      let modeler;

      await act(async () => {
        const result = await createModeler(diagramXml);

        modeler = result.modeler;
      });

      const elementRegistry = modeler.get('elementRegistry'),
            selection = modeler.get('selection'),
            propertiesPanel = modeler.get('propertiesPanel');

      const serviceTask = elementRegistry.get('ServiceTask_1');

      await act(() => selection.select(serviceTask));

      // when
      const entryId = propertiesPanel.getEntryId(serviceTask, [
        'extensionElements', 'values', 0, 'inputParameters', 1, 'source'
      ]);

      // then
      expect(entryId).to.eql('ServiceTask_1-input-1-source');
      expect(domQuery(`[data-entry-id="${ entryId }"]`, propertiesContainer)).to.exist;
    });

  });


  it('#attachTo', async function() {

    // given
    const container = domify('<div></div>');
    TestContainer.get(this).appendChild(container);

    const modules = [
      BpmnPropertiesPanel,
      BpmnPropertiesProvider
    ];

    const diagramXml = require('test/fixtures/simple.bpmn');

    const { modeler } = await createModeler(diagramXml, {
      propertiesPanel: {},
      additionalModules: modules
    });

    const propertiesPanel = modeler.get('propertiesPanel');

    // when
    propertiesPanel.attachTo(container);

    // then
    expect(domQuery('.bio-properties-panel', container)).to.exist;
  });


  it('#detach', async function() {

    // given
    const container = domify('<div></div>');
    TestContainer.get(this).appendChild(container);

    const modules = [
      BpmnPropertiesPanel,
      BpmnPropertiesProvider
    ];

    const diagramXml = require('test/fixtures/simple.bpmn');

    // when
    const { modeler } = await createModeler(diagramXml, {
      propertiesPanel: {},
      additionalModules: modules
    });

    const propertiesPanel = modeler.get('propertiesPanel');

    propertiesPanel.attachTo(container);

    // when
    propertiesPanel.detach();

    // then
    expect(domQuery('.bio-properties-panel', container)).to.not.exist;
  });


  describe('separate header container', function() {

    let headerContainer;

    beforeEach(function() {
      headerContainer = document.createElement('div');
      headerContainer.classList.add('properties-header-container');

      container.appendChild(headerContainer);
    });


    (singleStart === 'header' ? it.only : it)('should import simple process (separate header)', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      propertiesContainer.remove();
      headerContainer.remove();

      const sidebar = domify(`
        <div class="properties-container" style="display: flex; flex-direction: column;">
          <div class="sandbox-header" style="flex: none;"></div>
          <div class="sandbox-separator">separator</div>
          <div class="sandbox-body" style="flex: 1; overflow: hidden;"></div>
        </div>
      `);

      container.appendChild(sidebar);

      const headerEl = domQuery('.sandbox-header', sidebar);
      const bodyEl = domQuery('.sandbox-body', sidebar);

      // when
      const { modeler } = await createModeler(
        diagramXml,
        {
          propertiesPanel: {},
          additionalModules: [
            ZeebeBehaviorsModule,
            BpmnPropertiesPanel,
            BpmnPropertiesProvider,
            ZeebePropertiesProvider,
            CreateAppendAnythingModule,
            ZeebeVariableResolverModule
          ],
          moddleExtensions: {
            zeebe: ZeebeModdle
          },
          tooltip: ZeebeTooltipProvider
        }
      );

      const propertiesPanel = modeler.get('propertiesPanel');

      await act(() => propertiesPanel.attachTo(bodyEl, headerEl));

      // then
      expect(domQuery('.bio-properties-panel-header', headerEl)).to.exist;
    });


    it('should render header into the separate container', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      const { modeler } = await createModeler(diagramXml, {
        propertiesPanel: {}
      });

      const propertiesPanel = modeler.get('propertiesPanel');

      // when
      await act(() => propertiesPanel.attachTo(propertiesContainer, headerContainer));

      // then
      expect(domQuery('.bio-properties-panel-header', headerContainer)).to.exist;
      expect(domQuery('.bio-properties-panel-header', propertiesContainer)).to.not.exist;
      expect(domQuery('.bio-properties-panel-scroll-container', propertiesContainer)).to.exist;
    });


    it('should render custom header provider into the separate container', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      const { modeler } = await createModeler(diagramXml, {
        propertiesPanel: {},
        additionalModules: [
          ZeebeBehaviorsModule,
          BpmnPropertiesPanel,
          BpmnPropertiesProvider,
          ZeebePropertiesProvider,
          CustomHeaderProviderModule
        ]
      });

      const propertiesPanel = modeler.get('propertiesPanel');

      // when
      await act(() => propertiesPanel.attachTo(propertiesContainer, headerContainer));

      // then
      expect(getHeaderName(headerContainer)).to.eql('custom:Process_1');
      expect(domQuery('.bio-properties-panel-header', propertiesContainer)).to.not.exist;
    });


    it('should add theme selector for separate container', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      const { modeler } = await createModeler(diagramXml, {
        propertiesPanel: {}
      });

      const propertiesPanel = modeler.get('propertiesPanel');

      // when
      await act(() => propertiesPanel.attachTo(propertiesContainer, headerContainer));

      // then
      const header = domQuery('.bio-properties-panel-header', headerContainer);

      expect(header.closest('.bio-theme-parent')).to.exist;
    });


    it('should render header inline without a header container', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      const { modeler } = await createModeler(diagramXml, {
        propertiesPanel: {}
      });

      const propertiesPanel = modeler.get('propertiesPanel');

      // when
      await act(() => propertiesPanel.attachTo(propertiesContainer));

      // then
      expect(domQuery('.bio-properties-panel-header', propertiesContainer)).to.exist;
      expect(domQuery('.bio-properties-panel-header', headerContainer)).to.not.exist;
    });


    it('should throw if header container cannot be resolved', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      const { modeler } = await createModeler(diagramXml, {
        propertiesPanel: {}
      });

      const propertiesPanel = modeler.get('propertiesPanel');

      // when
      expect(() => propertiesPanel.attachTo(propertiesContainer, '.does-not-exist'))
        .to.throw('header container not found');
    });


    it('should update separate header on selection change', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      let modeler;
      await act(async () => {
        ({ modeler } = await createModeler(diagramXml, {
          propertiesPanel: {}
        }));
      });

      const propertiesPanel = modeler.get('propertiesPanel'),
            selection = modeler.get('selection'),
            elementRegistry = modeler.get('elementRegistry');

      await act(() => propertiesPanel.attachTo(propertiesContainer, headerContainer));

      // when
      await act(() => selection.select(elementRegistry.get('StartEvent_1')));

      // then
      expect(getHeaderName(headerContainer)).to.eql('start');
    });


    it('should detach header container', async function() {

      // given
      const diagramXml = require('test/fixtures/simple.bpmn');

      const { modeler } = await createModeler(diagramXml, {
        propertiesPanel: {}
      });

      const propertiesPanel = modeler.get('propertiesPanel');

      await act(() => propertiesPanel.attachTo(propertiesContainer, headerContainer));

      // assume
      expect(domQuery('.bio-properties-panel-header', headerContainer)).to.exist;

      // when
      propertiesPanel.detach();

      // then
      expect(domQuery('.bio-properties-panel-header', headerContainer)).to.not.exist;
      expect(domQuery('.bio-properties-panel-scroll-container', propertiesContainer)).to.not.exist;
    });

  });


  it('#setLayout', async function() {

    // given
    const newLayout = {
      myCustomLayout: 'foo'
    };
    const spy = sinon.spy();

    const container = domify('<div></div>');
    TestContainer.get(this).appendChild(container);

    const diagramXml = require('test/fixtures/service-task.bpmn');

    const { modeler } = await createModeler(diagramXml);

    const eventBus = modeler.get('eventBus');
    const propertiesPanel = modeler.get('propertiesPanel');

    eventBus.on('propertiesPanel.setLayout', spy);

    // when
    propertiesPanel.setLayout(newLayout);

    // then
    expect(spy).to.have.been.calledOnce;
    expect(spy).to.have.been.calledWith(sinon.match({ layout: newLayout }));
  });


  describe('event emitting', function() {

    it('should emit <propertiesPanel.attach>', async function() {

      // given
      const spy = sinon.spy();

      const container = domify('<div></div>');
      TestContainer.get(this).appendChild(container);

      const diagramXml = require('test/fixtures/service-task.bpmn');

      const { modeler } = await createModeler(diagramXml);

      const eventBus = modeler.get('eventBus');
      const propertiesPanel = modeler.get('propertiesPanel');

      eventBus.on('propertiesPanel.attach', spy);

      // when
      propertiesPanel.attachTo(container);

      // then
      expect(spy).to.have.been.calledOnce;
    });


    it('should emit <propertiesPanel.detach>', async function() {

      // given
      const spy = sinon.spy();

      const diagramXml = require('test/fixtures/service-task.bpmn');

      const { modeler } = await createModeler(diagramXml);

      const eventBus = modeler.get('eventBus');
      const propertiesPanel = modeler.get('propertiesPanel');

      eventBus.on('propertiesPanel.detach', spy);

      // when
      propertiesPanel.detach();

      // then
      expect(spy).to.have.been.calledOnce;
    });


    it('should emit <propertiesPanel.rendered>', async function() {

      // given
      const spy = sinon.spy();

      const diagramXml = require('test/fixtures/service-task.bpmn');

      const { modeler } = await createModeler(diagramXml);

      const eventBus = modeler.get('eventBus');
      const propertiesPanel = modeler.get('propertiesPanel');

      eventBus.on('propertiesPanel.rendered', spy);

      // when
      propertiesPanel._render();

      // then
      expect(spy).to.have.been.calledOnce;
    });


    it('should NOT emit <propertiesPanel.rendered> on attach', async function() {

      // given
      const spy = sinon.spy();

      const container = domify('<div></div>');
      TestContainer.get(this).appendChild(container);

      const diagramXml = require('test/fixtures/service-task.bpmn');

      const { modeler } = await createModeler(diagramXml);

      const eventBus = modeler.get('eventBus');
      const propertiesPanel = modeler.get('propertiesPanel');

      eventBus.on('propertiesPanel.rendered', spy);

      // when
      propertiesPanel.attachTo(container);

      // then
      expect(spy).to.not.have.been.called;
    });


    it('should emit <propertiesPanel.destroyed>', async function() {

      // given
      const spy = sinon.spy();

      const diagramXml = require('test/fixtures/service-task.bpmn');

      const { modeler } = await createModeler(diagramXml);

      const eventBus = modeler.get('eventBus');
      const propertiesPanel = modeler.get('propertiesPanel');

      eventBus.on('propertiesPanel.destroyed', spy);

      // when
      propertiesPanel._destroy();

      // then
      expect(spy).to.have.been.calledOnce;
    });

  });


  // TODO: fix propertiesPanel.showEntry behavior
  describe.skip('showEntry integration', function() {

    it('should show and focus entry', async function() {

      // given
      const diagramXml = require('test/fixtures/service-task.bpmn');

      let modeler;

      await act(async () => {
        ({ modeler } = await createModeler(diagramXml, {
          propertiesPanel: {
            parent: propertiesContainer
          }
        }));
      });

      await act(() => {
        const elementRegistry = modeler.get('elementRegistry'),
              eventBus = modeler.get('eventBus'),
              selection = modeler.get('selection');

        // when
        selection.select(elementRegistry.get('ServiceTask_1'));

        eventBus.fire('propertiesPanel.showEntry', {
          id: 'name'
        });
      });

      // then
      expect(document.activeElement).to.exist;
      expect(document.activeElement.closest('.bio-properties-panel-entry')).to.exist;
      expect(document.activeElement.closest('.bio-properties-panel-entry').getAttribute('data-entry-id')).to.equal('name');
    });


    it('should show and focus entry (nested)', async function() {

      // given
      const diagramXml = require('test/fixtures/service-task.bpmn');

      let modeler;

      await act(async () => {
        ({ modeler } = await createModeler(diagramXml, {
          propertiesPanel: {
            parent: propertiesContainer
          }
        }));
      });

      await act(() => {
        const elementRegistry = modeler.get('elementRegistry'),
              eventBus = modeler.get('eventBus'),
              selection = modeler.get('selection');

        // when
        selection.select(elementRegistry.get('ServiceTask_1'));

        eventBus.fire('propertiesPanel.showEntry', {
          id: 'ServiceTask_1-input-0-target'
        });
      });


      // then
      expect(document.activeElement).to.exist;
      expect(document.activeElement.closest('.bio-properties-panel-entry')).to.exist;
      expect(document.activeElement.closest('.bio-properties-panel-entry').getAttribute('data-entry-id')).to.equal('ServiceTask_1-input-0-target');
    });

  });


  describe('feel popup', function() {

    withPropertiesPanel('>=3.5')('should render feel popup in given container', async function() {

      // given
      const diagramXml = require('test/fixtures/service-task.bpmn');

      let modeler;

      await act(async () => {
        ({ modeler } = await createModeler(diagramXml, {
          propertiesPanel: {
            parent: propertiesContainer,
            feelPopupContainer: container
          }
        }));
      });

      await act(() => {
        const elementRegistry = modeler.get('elementRegistry'),
              selection = modeler.get('selection');

        selection.select(elementRegistry.get('ServiceTask_1'));
      });

      // when
      await triggerPopupOpen('ServiceTask_1-input-0-source', container);

      const feelPopup = getFeelPopupElement(container);

      // then
      expect(feelPopup).to.exist;
      expect(container.contains(feelPopup), 'popup should be rendered in configured container').to.be.true;
    });


    it('should render links', async function() {

      // given
      const diagramXml = require('test/fixtures/service-task.bpmn');

      let modeler;

      await act(async () => {
        ({ modeler } = await createModeler(diagramXml, {
          propertiesPanel: {
            parent: propertiesContainer,
            feelPopupContainer: container,
            getFeelPopupLinks: (type) => {
              if (type === 'feel') {
                return [
                  { href: 'https://foo.com/', title: 'Foo' },
                  { href: 'https://bar.com/', title: 'Bar' }
                ];
              }

              return [];
            }
          }
        }));
      });

      await act(() => {
        const elementRegistry = modeler.get('elementRegistry'),
              selection = modeler.get('selection');

        selection.select(elementRegistry.get('ServiceTask_1'));
      });

      // when
      await triggerPopupOpen('ServiceTask_1-input-0-source', container);

      const feelPopup = getFeelPopupElement(container);

      // then
      expect(feelPopup).to.exist;

      const links = domQueryAll('.bio-properties-panel-feel-popup__title-link', container);

      expect(links.length).to.equal(2);

      expect(links[0].href).to.equal('https://foo.com/');
      expect(links[0].textContent).to.equal('Foo');

      expect(links[1].href).to.equal('https://bar.com/');
      expect(links[1].textContent).to.equal('Bar');
    });


    describe('module support', function() {

      let modeler;

      beforeEach(async function() {

        const diagramXml = require('test/fixtures/service-task.bpmn');

        await act(async () => {
          ({ modeler } = await createModeler(diagramXml, {
            propertiesPanel: {
              parent: propertiesContainer,
              feelPopupContainer: container
            }
          }));
        });

        await act(() => {
          const elementRegistry = modeler.get('elementRegistry'),
                selection = modeler.get('selection');

          selection.select(elementRegistry.get('ServiceTask_1'));
        });
      });


      withPropertiesPanel('>=3.7')('should listen on <feelPopup.opened>', async function() {

        // given
        const spy = sinon.spy();

        const eventBus = modeler.get('eventBus');

        // assume
        eventBus.fire('propertiesPanel.showEntry', {
          id: 'ServiceTask_1-input-0-source'
        });

        eventBus.on('feelPopup.opened', spy);

        // when
        await triggerPopupOpen('ServiceTask_1-input-0-source', container);

        // then
        expect(getFeelPopupElement(container)).to.exist;

        expect(spy).to.have.been.calledOnce;
      });


      withPropertiesPanel('>=3.7')('should listen on <feelPopup.closed>', async function() {

        // given
        const spy = sinon.spy();

        const eventBus = modeler.get('eventBus');

        eventBus.on('feelPopup.closed', spy);

        // assume
        await showEntry('ServiceTask_1-input-0-source');

        await triggerPopupOpen('ServiceTask_1-input-0-source', container);

        // assume
        expect(getFeelPopupElement(container)).to.exist;

        await triggerPopupClose(container);

        // then
        expect(spy).to.have.been.calledOnce;
      });


      withPropertiesPanel('>=3.7')('#open', async function() {

        // given
        const feelPopup = modeler.get('feelPopup');

        // when
        await act(() => {
          feelPopup.open(
            'ServiceTask_1-input-0-source',
            { type: 'feel' },
            document.body
          );
        });

        // then
        expect(getFeelPopupElement(container)).to.exist;
      });


      withPropertiesPanel('>=3.7')('#close', async function() {

        // given
        const feelPopup = modeler.get('feelPopup');

        await act(() => {
          feelPopup.open(
            'ServiceTask_1-input-0-source',
            { type: 'feel' },
            document.body
          );
        });

        // assume
        expect(getFeelPopupElement(container)).to.exist;

        // when
        await act(() => {
          feelPopup.close();
        });

        // then
        expect(getFeelPopupElement(container)).to.not.exist;
      });


      withPropertiesPanel('>=3.7')('#isOpen', async function() {

        // given
        const feelPopup = modeler.get('feelPopup');

        await act(() => {
          feelPopup.open(
            'ServiceTask_1-input-0-source',
            { type: 'feel' },
            document.body
          );
        });

        // assume
        expect(feelPopup.isOpen()).to.be.true;

        // when
        await act(() => {
          feelPopup.close();
        });

        // then
        expect(feelPopup.isOpen()).to.be.false;
      });

    });

  });


  describe('a11y', function() {

    it('camunda 7 bpmn should have no violations', async function() {

      // given

      // (0) this test needs some time
      this.timeout(5000);

      const diagramXml = require('test/fixtures/a11y-c7.bpmn');

      // (1) ensure fully opened properties panel
      let modeler;
      await act(async () => {
        const result = await createModeler(
          diagramXml,
          {
            additionalModules: [
              CamundaBehaviorsModule,
              BpmnPropertiesPanel,
              BpmnPropertiesProvider,
              CamundaPropertiesProvider
            ],
            moddleExtensions: {
              camunda: CamundaModdle
            },
            layout: {
              groups: {
                'general': { open: true },
                'documentation': { open: true },
                'multiInstance': { open: true },
                'CamundaPlatform__Implementation': { open: true },
                'CamundaPlatform__AsynchronousContinuations': { open: true },
                'CamundaPlatform__JobExecution': { open: true },
                'CamundaPlatform__Input': { open: true },
                'CamundaPlatform__Output': { open: true },
                'CamundaPlatform__ConnectorInput': { open: true },
                'CamundaPlatform__ConnectorOutput': { open: true },
                'CamundaPlatform__ExecutionListener': { open: true },
                'CamundaPlatform__ExtensionProperties': { open: true },
                'CamundaPlatform__FieldInjection': { open: true }
              }
            }
          }
        );
        modeler = result.modeler;
      });

      const selection = modeler.get('selection');
      const elementRegistry = modeler.get('elementRegistry');

      await act(() => selection.select(elementRegistry.get('ServiceTask_1')));

      // (2) open nested lists
      const input1 = domQuery('[data-entry-id="ServiceTask_1-inputParameter-0"]', propertiesContainer);
      const inputHeader = domQuery('.bio-properties-panel-collapsible-entry-header', input1);
      const inputMapHeader = domQuery('.bio-properties-panel-list-entry-header', input1);
      const entry = domQuery('[data-entry-id="ServiceTask_1-inputParameter-0-mapEntry-0"]', input1);
      const entryHeader = domQuery('.bio-properties-panel-collapsible-entry-header', entry);

      await act(() => {
        inputHeader.click();
        inputMapHeader.click();
        entryHeader.click();
      });

      // when
      await expectNoViolations(propertiesContainer);
    });


    it('camunda 8 bpmn with element template should have no violations', async function() {

      // given

      // (0) this test needs some time
      this.timeout(5000);

      const diagramXml = require('test/fixtures/a11y-c8.bpmn');

      // (1) ensure fully opened properties panel
      let modeler;
      await act(async () => {
        const result = await createModeler(
          diagramXml,
          {
            additionalModules: [
              CamundaBehaviorsModule,
              BpmnPropertiesPanel,
              BpmnPropertiesProvider,
              CamundaPropertiesProvider
            ],
            moddleExtensions: {
              camunda: CamundaModdle
            },
            layout: {
              groups: {
                'general': { open: true },
                'documentation': { open: true },
                'ElementTemplates__CustomProperties-script': { open: true },
                'ElementTemplates__CustomProperties-worker': { open: true },
                'ElementTemplates__CustomProperties-prerun': { open: true },
                'ElementTemplates__CustomProperties-postrun': { open: true },
                'ElementTemplates__CustomProperties-input': { open: true },
                'Zeebe__ExecutionListeners': { open: true },
              }
            }
          }
        );
        modeler = result.modeler;
      });

      const selection = modeler.get('selection');
      const elementRegistry = modeler.get('elementRegistry');

      await act(() => selection.select(elementRegistry.get('RpaConnector_1')));


      // when
      await expectNoViolations(propertiesContainer);
    });

  });

});


// helpers /////////////////////

function getGroup(container, id) {
  return domQuery(`[data-group-id="group-${id}"`, container);
}

function getGroupLabel(container, id) {
  return domQuery('.bio-properties-panel-group-header-title', getGroup(container, id)).textContent;
}

function createGroup(id, label) {
  return {
    id,
    label,
    entries: [
      {
        id: `${ id }-entry`,
        component: () => null
      }
    ]
  };
}

class LateInitProvider {
  constructor(propertiesPanel) {
    propertiesPanel.registerProvider(this);

    this._groups = [ createGroup('late-init', 'Late init') ];
  }

  getGroups() {
    return (groups) => [ ...groups, ...this._groups ];
  }
}

class CustomHeaderProvider {
  constructor() {
    this.prefix = 'custom';
  }

  getElementLabel(element) {
    return `${ this.prefix }:${ element.id }`;
  }

  getElementIcon() {
    return null;
  }

  getTypeLabel() {
    return 'Custom type';
  }
}

const CustomHeaderProviderModule = {
  propertiesPanelHeaderProvider: [ 'type', CustomHeaderProvider ]
};

function getHeaderName(container) {
  return domQuery('.bio-properties-panel-header-label', container).innerText;
}

function getFeelPopupElement(container) {
  return domQuery('.bio-properties-panel-feel-popup', container);
}

function triggerPopupOpen(id, container) {
  const openButton = container.querySelector(`[data-entry-id="${id}"] .bio-properties-panel-open-feel-popup`);

  expect(openButton, `<${id}> popup open el`).to.exist;

  return act(() => openButton.click());
}

function triggerPopupClose(container) {
  const closeButton = domQuery('.bio-properties-panel-popup__close', container);

  expect(closeButton, 'popup close button').to.exist;

  return act(() => closeButton.click());
}

function showEntry(id) {

  return act(() => getBpmnJS().invoke(eventBus => {
    eventBus.fire('propertiesPanel.showEntry', {
      id
    });
  }));
}

// helper //////////////////

function getTaskDefinition(element) {
  const businessObject = getBusinessObject(element);

  return getExtensionElementsList(businessObject, 'zeebe:TaskDefinition')[0];
}

function getName(element) {
  const businessObject = getBusinessObject(element);

  return businessObject.get('name');
}

function getLinkName(element) {
  const businessObject = getBusinessObject(element);

  return businessObject.get('eventDefinitions')[0].get('name');
}
