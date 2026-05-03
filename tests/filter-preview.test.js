import '@babel/polyfill';
import { assert, expect, test } from 'vitest';
import { hasSameElements } from '@flekschas/utils';

import createScatterplot from '../src';

import { createCanvas, wait } from './utils';

test('filterPreview() does not affect current filter state (状态隔离)', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [-0.5, -0.5],
    [0, 0],
    [0.5, 0.5],
    [-0.5, 0.5],
    [0.5, -0.5],
  ];

  await scatterplot.draw(points);

  await scatterplot.filter([0, 2]);
  await wait(10);

  expect(scatterplot.get('isPointsFiltered')).toBe(true);
  expect(
    hasSameElements(scatterplot.get('filteredPoints'), [0, 2])
  ).toBe(true);

  const conditions = [
    { field: 'x', type: 'range', min: -0.1, max: 0.6 },
  ];

  await scatterplot.filterPreview(conditions);
  await wait(10);

  expect(scatterplot.get('isFilterPreviewActive')).toBe(true);
  expect(scatterplot.get('isPointsFiltered')).toBe(true);
  expect(
    hasSameElements(scatterplot.get('filteredPoints'), [0, 2])
  ).toBe(true);

  scatterplot.destroy();
});

test('applyFilterPreview() updates all states consistently (应用后一致性)', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [-0.5, -0.5],
    [0, 0],
    [0.5, 0.5],
    [-0.5, 0.5],
    [0.5, -0.5],
  ];

  await scatterplot.draw(points);

  scatterplot.select([1, 2, 4]);
  await wait(10);
  expect(
    hasSameElements(scatterplot.get('selectedPoints'), [1, 2, 4])
  ).toBe(true);

  const conditions = [
    { field: 'x', type: 'range', min: -0.1, max: 0.6 },
  ];

  await scatterplot.filterPreview(conditions);
  await wait(10);

  expect(scatterplot.get('isFilterPreviewActive')).toBe(true);

  await scatterplot.applyFilterPreview();
  await wait(10);

  expect(scatterplot.get('isFilterPreviewActive')).toBe(false);
  expect(scatterplot.get('isPointsFiltered')).toBe(true);

  const filteredPoints = scatterplot.get('filteredPoints');
  expect(hasSameElements(filteredPoints, [1, 2, 4])).toBe(true);

  const selectedPoints = scatterplot.get('selectedPoints');
  expect(
    hasSameElements(selectedPoints, [1, 2, 4])
  ).toBe(true);

  const pointsInView = scatterplot.get('pointsInView');
  expect(hasSameElements(pointsInView, [1, 2, 4])).toBe(true);

  scatterplot.destroy();
});

test('cancelFilterPreview() does not affect current filter state (取消不污染)', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [-0.5, -0.5],
    [0, 0],
    [0.5, 0.5],
    [-0.5, 0.5],
    [0.5, -0.5],
  ];

  await scatterplot.draw(points);

  await scatterplot.filter([0, 3]);
  await wait(10);

  expect(scatterplot.get('isPointsFiltered')).toBe(true);
  expect(
    hasSameElements(scatterplot.get('filteredPoints'), [0, 3])
  ).toBe(true);

  const conditions = [
    { field: 'x', type: 'range', min: -0.1, max: 0.6 },
  ];

  await scatterplot.filterPreview(conditions);
  await wait(10);

  expect(scatterplot.get('isFilterPreviewActive')).toBe(true);

  const wasActive = scatterplot.cancelFilterPreview();
  expect(wasActive).toBe(true);

  expect(scatterplot.get('isFilterPreviewActive')).toBe(false);
  expect(scatterplot.get('isPointsFiltered')).toBe(true);
  expect(
    hasSameElements(scatterplot.get('filteredPoints'), [0, 3])
  ).toBe(true);

  scatterplot.destroy();
});

test('filterPreview/filterCancel/filterApply events are published correctly (事件/UI 示例联动)', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [-0.5, -0.5],
    [0, 0],
    [0.5, 0.5],
  ];

  await scatterplot.draw(points);

  let previewEvent = null;
  let cancelEvent = false;
  let applyEvent = null;

  scatterplot.subscribe('filterPreview', (event) => {
    previewEvent = event;
  });

  scatterplot.subscribe('filterCancel', () => {
    cancelEvent = true;
  });

  scatterplot.subscribe('filterApply', (event) => {
    applyEvent = event;
  });

  const conditions = [
    { field: 'x', type: 'range', min: -0.1, max: 0.6 },
  ];

  await scatterplot.filterPreview(conditions);
  await wait(20);

  expect(previewEvent).not.toBe(null);
  expect(previewEvent.indices.length).toBe(2);
  expect(cancelEvent).toBe(false);
  expect(applyEvent).toBe(null);

  scatterplot.cancelFilterPreview();
  await wait(10);

  expect(cancelEvent).toBe(true);

  previewEvent = null;
  cancelEvent = false;

  await scatterplot.filterPreview(conditions);
  await wait(20);

  expect(previewEvent).not.toBe(null);

  await scatterplot.applyFilterPreview();
  await wait(10);

  expect(applyEvent).not.toBe(null);
  expect(applyEvent.points.length).toBe(2);

  scatterplot.destroy();
});

test('filterPreview with include/exclude category fields works (分类字段筛选)', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [-0.5, -0.5, 0],
    [0, 0, 1],
    [0.5, 0.5, 0],
    [-0.5, 0.5, 2],
    [0.5, -0.5, 1],
  ];

  await scatterplot.draw(points);

  const includeConditions = [
    { field: 'z', type: 'include', value: 1 },
  ];

  const includeResult = await scatterplot.filterPreview(includeConditions);
  await wait(10);

  expect(includeResult).not.toBe(null);
  expect(includeResult.indices.length).toBe(2);
  expect(hasSameElements(includeResult.indices, [1, 4])).toBe(true);

  scatterplot.cancelFilterPreview();

  const excludeConditions = [
    { field: 'z', type: 'exclude', value: 0 },
  ];

  const excludeResult = await scatterplot.filterPreview(excludeConditions);
  await wait(10);

  expect(excludeResult).not.toBe(null);
  expect(excludeResult.indices.length).toBe(3);
  expect(hasSameElements(excludeResult.indices, [1, 3, 4])).toBe(true);

  scatterplot.destroy();
});
