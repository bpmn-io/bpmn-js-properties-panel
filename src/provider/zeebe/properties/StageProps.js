import {
  getBusinessObject,
  is
} from 'bpmn-js/lib/util/ModelUtil';

import {
  isToggleSwitchEntryEdited,
  ToggleSwitchEntry
} from '@bpmn-io/properties-panel';

import { useService } from '../../../hooks';

import { createElement } from '../../../utils/ElementUtil';

import {
  addExtensionElements,
  getExtensionElementsList,
  removeExtensionElements
} from '../../../utils/ExtensionElementsUtil';

import { SELECTOR_ENTRY_IDS } from '../utils/EntryIdUtil';

/**
 * Stage marker (`zeebe:Stage`) of a top-level sub-process in a case.
 *
 * A stage marker that is already set always shows, so that it can be
 * removed where it does not count, for example on a nested sub-process.
 */
export function StageProps(props) {
  const {
    element
  } = props;

  if (!is(element, 'bpmn:SubProcess')) {
    return [];
  }

  const businessObject = getBusinessObject(element);

  if (!getStage(businessObject) && !canBeStage(businessObject)) {
    return [];
  }

  return [
    {
      id: SELECTOR_ENTRY_IDS.isStage,
      component: IsStage,
      isEdited: isToggleSwitchEntryEdited
    }
  ];
}

function IsStage(props) {
  const { element } = props;

  const bpmnFactory = useService('bpmnFactory'),
        commandStack = useService('commandStack'),
        translate = useService('translate');

  const businessObject = getBusinessObject(element);

  const getValue = () => !!getStage(businessObject);

  const setValue = (value) => {
    if (value) {
      const stage = createElement('zeebe:Stage', {}, null, bpmnFactory);

      addExtensionElements(element, businessObject, stage, bpmnFactory, commandStack);
    } else {
      removeExtensionElements(element, businessObject, getStage(businessObject), commandStack);
    }
  };

  return ToggleSwitchEntry({
    element,
    id: SELECTOR_ENTRY_IDS.isStage,
    label: translate('Stage'),
    switcherLabel: getValue() ? translate('On') : translate('Off'),
    getValue,
    setValue
  });
}


// helper //////////////////

function getStage(businessObject) {
  return getExtensionElementsList(businessObject, 'zeebe:Stage')[ 0 ];
}

/**
 * A sub-process can be a stage if it is directly in a case, and if it is not a
 * non-interrupting event sub-process.
 */
function canBeStage(businessObject) {
  const parent = businessObject.$parent;

  return is(parent, 'bpmn:Process')
    && getExtensionElementsList(parent, 'zeebe:Case').length > 0
    && !isNonInterruptingEventSubProcess(businessObject);
}

function isNonInterruptingEventSubProcess(businessObject) {
  return businessObject.get('triggeredByEvent') && businessObject.get('flowElements').some(
    flowElement => is(flowElement, 'bpmn:StartEvent') && flowElement.get('isInterrupting') === false
  );
}
