/**
 * OpenBPT moddle extension:
 * - adds a name to data associations
 */
export default {
  name: 'OpenBPT',
  prefix: 'openbpt',
  uri: 'https://github.com/bptlab/openbpt-modeler-bpmn/schema',
  xml: {
    tagAlias: 'lowerCase'
  },
  types: [
    {
      name: 'NamedDataAssociation',
      extends: [ 'bpmn:DataAssociation' ],
      properties: [
        {
          name: 'name',
          isAttr: true,
          type: 'String'
        }
      ]
    }
  ]
};
