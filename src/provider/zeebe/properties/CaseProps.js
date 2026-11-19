import {
  getBusinessObject,
  is
} from 'bpmn-js/lib/util/ModelUtil';

import {
  isTextFieldEntryEdited,
  isToggleSwitchEntryEdited,
  TextFieldEntry,
  ToggleSwitchEntry
} from '@bpmn-io/properties-panel';

import { useService } from '../../../hooks';

import { createElement } from '../../../utils/ElementUtil';

import {
  addExtensionElements,
  getExtensionElementsList,
  removeExtensionElements
} from '../../../utils/ExtensionElementsUtil';

import {
  getSingletonEntryId,
  SELECTOR_ENTRY_IDS
} from '../utils/EntryIdUtil';

/**
 * Case marker (`zeebe:Case`) of a process: marks the process as a case and
 * names its title variable and its case form.
 */
export function CaseProps(props) {
  const {
    element
  } = props;

  const process = getProcess(element);

  if (!process) {
    return [];
  }

  const entries = [
    {
      id: SELECTOR_ENTRY_IDS.isCase,
      component: IsCase,
      isEdited: isToggleSwitchEntryEdited
    }
  ];

  if (getCase(process)) {
    entries.push(
      {
        id: getSingletonEntryId('zeebe:Case', 'title'),
        component: CaseTitle,
        isEdited: isTextFieldEntryEdited
      },
      {
        id: getSingletonEntryId('zeebe:Case', 'caseForm'),
        component: CaseForm,
        isEdited: isTextFieldEntryEdited
      }
    );
  }

  return entries;
}

function IsCase(props) {
  const { element } = props;

  const bpmnFactory = useService('bpmnFactory'),
        commandStack = useService('commandStack'),
        translate = useService('translate');

  const process = getProcess(element);

  const getValue = () => !!getCase(process);

  const setValue = (value) => {
    if (value) {
      const caseMarker = createElement('zeebe:Case', {}, null, bpmnFactory);

      addExtensionElements(element, process, caseMarker, bpmnFactory, commandStack);
    } else {
      removeExtensionElements(element, process, getCase(process), commandStack);
    }
  };

  return ToggleSwitchEntry({
    element,
    id: SELECTOR_ENTRY_IDS.isCase,
    label: translate('Case'),
    switcherLabel: getValue() ? translate('On') : translate('Off'),
    getValue,
    setValue
  });
}

function CaseTitle(props) {
  const { element } = props;

  const commandStack = useService('commandStack'),
        debounce = useService('debounceInput'),
        translate = useService('translate');

  return TextFieldEntry({
    element,
    id: getSingletonEntryId('zeebe:Case', 'title'),
    label: translate('Title variable'),
    getValue: () => getCase(getProcess(element)).get('title'),
    setValue: (value) => updateCase(element, { title: value }, commandStack),
    debounce
  });
}

function CaseForm(props) {
  const { element } = props;

  const commandStack = useService('commandStack'),
        debounce = useService('debounceInput'),
        translate = useService('translate');

  return TextFieldEntry({
    element,
    id: getSingletonEntryId('zeebe:Case', 'caseForm'),
    label: translate('Case form ID'),
    getValue: () => getCase(getProcess(element)).get('caseForm'),
    setValue: (value) => updateCase(element, { caseForm: value }, commandStack),
    debounce
  });
}


// helper //////////////////

function getProcess(element) {
  if (is(element, 'bpmn:Process')) {
    return getBusinessObject(element);
  }

  if (is(element, 'bpmn:Participant')) {
    return getBusinessObject(element).get('processRef');
  }

  return null;
}

function getCase(process) {
  return getExtensionElementsList(process, 'zeebe:Case')[ 0 ];
}

function updateCase(element, properties, commandStack) {
  commandStack.execute('element.updateModdleProperties', {
    element,
    moddleElement: getCase(getProcess(element)),
    properties
  });
}
