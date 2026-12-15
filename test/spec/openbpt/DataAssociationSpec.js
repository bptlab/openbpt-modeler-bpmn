import { expect } from 'chai';

import {
  bootstrapModeler,
  getBpmnJS,
  inject
} from 'test/TestHelper';

import {
  query as domQuery
} from 'min-dom';

import {
  is
} from 'lib/util/ModelUtil';


/**
 * Regression tests for the OpenBPT extensions on top of bpmn-js:
 *
 * - lib/moddle/openbpt.js: `openbpt:name` on data associations
 * - lib/util/LabelUtil.js: external, editable labels for data associations
 * - lib/features/context-pad/ContextPadProvider.js: append data object reference
 */
describe('openbpt - data associations', function() {

  var diagramXML = require('./data-associations.bpmn');

  beforeEach(bootstrapModeler(diagramXML));


  describe('moddle', function() {

    it('should import name', inject(function(elementRegistry) {

      // when
      var association = elementRegistry.get('DataOutputAssociation_1');

      // then
      expect(association.businessObject.name).to.eql('write order');
    }));


    it('should export name as openbpt:name', async function() {

      // when
      var { xml } = await getBpmnJS().saveXML();

      // then
      expect(xml).to.contain('openbpt:name="write order"');
    });

  });


  describe('import', function() {

    it('should import external label', inject(function(elementRegistry) {

      // when
      var association = elementRegistry.get('DataOutputAssociation_1');

      // then
      expect(association.label).to.exist;
      expect(association.label.businessObject).to.equal(association.businessObject);
      expect(association.label).to.have.bounds({ x: 270, y: 90, width: 72, height: 14 });
    }));


    it('should NOT import label for unnamed association', inject(function(elementRegistry) {

      // when
      var association = elementRegistry.get('DataInputAssociation_1');

      // then
      expect(association.label).not.to.exist;
    }));

  });


  describe('modeling', function() {

    var association;

    beforeEach(inject(function(elementRegistry, modeling) {

      // given
      association = elementRegistry.get('DataInputAssociation_1');

      // when
      modeling.updateLabel(association, 'read order');
    }));


    it('<do>', function() {

      // then
      expect(association.businessObject.name).to.eql('read order');
      expect(association.label).to.exist;
    });


    it('<undo>', inject(function(commandStack) {

      // when
      commandStack.undo();

      // then
      // label handler restores the empty name as `''`, same as for other elements
      expect(association.businessObject.name).not.to.be.ok;
      expect(association.label).not.to.exist;
    }));


    it('<redo>', inject(function(commandStack) {

      // when
      commandStack.undo();
      commandStack.redo();

      // then
      expect(association.businessObject.name).to.eql('read order');
      expect(association.label).to.exist;
    }));


    it('should export created name', async function() {

      // when
      var { xml } = await getBpmnJS().saveXML();

      // then
      expect(xml).to.contain('openbpt:name="read order"');
    });


    it('should remove label on empty name', inject(function(modeling) {

      // when
      modeling.updateLabel(association, '');

      // then
      expect(association.label).not.to.exist;
    }));

  });


  describe('label editing', function() {

    it('should activate on unnamed association', inject(function(elementRegistry, directEditing) {

      // given
      var association = elementRegistry.get('DataInputAssociation_1');

      // when
      directEditing.activate(association);

      // then
      expect(directEditing.isActive()).to.be.true;
    }));


    it('should update name', inject(function(elementRegistry, directEditing) {

      // given
      var association = elementRegistry.get('DataOutputAssociation_1');

      directEditing.activate(association);

      // when
      directEditing._textbox.content.innerText = 'update order';
      directEditing.complete();

      // then
      expect(association.businessObject.name).to.eql('update order');
    }));

  });


  describe('context pad', function() {

    function getEntries(element) {
      return getBpmnJS().invoke(function(contextPad) {
        contextPad.open(element, true);

        return contextPad._current.entries;
      });
    }


    it('should provide append data object reference for task', inject(function(elementRegistry) {

      // when
      var entries = getEntries(elementRegistry.get('Task_1'));

      // then
      expect(entries).to.have.property('append.data-object-reference');
    }));


    it('should NOT provide append data object reference for compensation task', inject(
      function(elementRegistry) {

        // when
        var entries = getEntries(elementRegistry.get('CompensationTask'));

        // then
        expect(entries).not.to.have.property('append.data-object-reference');
      }
    ));


    it('should append data object reference', inject(function(elementRegistry, contextPad, canvas) {

      // given
      var task = elementRegistry.get('Task_2');

      contextPad.open(task);

      var entry = domQuery('[data-action="append.data-object-reference"]', canvas.getContainer());

      // when
      contextPad.trigger('click', {
        target: entry,
        preventDefault: function() {},
        clientX: 100,
        clientY: 100
      });

      // then
      var outgoing = task.outgoing.filter(function(connection) {
        return is(connection, 'bpmn:DataOutputAssociation');
      });

      expect(outgoing).to.have.length(1);
      expect(is(outgoing[0].target, 'bpmn:DataObjectReference')).to.be.true;
    }));

  });

});
