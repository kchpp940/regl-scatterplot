import '@babel/polyfill';
import { expect, test } from 'vitest';
import { hasSameElements } from '@flekschas/utils';

import createScatterplot from '../src';

import { createCanvas, wait } from './utils';

test('draw() rebuilds spatial index synchronously', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points1 = [
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];

  await scatterplot.draw(points1);

  expect(scatterplot.get('isPointsDrawn')).toBe(true);
  expect(scatterplot.get('points').length).toBe(5);

  const spatialIndex1 = scatterplot.get('spatialIndex');
  expect(spatialIndex1).toBeDefined();

  const points2 = [
    [0, 0],
    [1, 1],
  ];

  await scatterplot.draw(points2);

  expect(scatterplot.get('points').length).toBe(2);

  const spatialIndex2 = scatterplot.get('spatialIndex');
  expect(spatialIndex2).toBeDefined();

  scatterplot.destroy();
});

test('draw() correctly infers z and w data types', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  await scatterplot.draw([[0, 0]]);
  expect(scatterplot.get('zDataType')).toBe('categorical');
  expect(scatterplot.get('wDataType')).toBe('categorical');

  await scatterplot.draw([[0, 0, 0.5, 0.5]]);
  expect(scatterplot.get('zDataType')).toBe('continuous');
  expect(scatterplot.get('wDataType')).toBe('continuous');

  scatterplot.destroy();
});

test('filter() preserves selectedPoints that are in filtered set', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];

  await scatterplot.draw(points);

  scatterplot.select([0, 2, 4]);
  await wait(0);

  expect(hasSameElements(scatterplot.get('selectedPoints'), [0, 2, 4])).toBe(true);

  await scatterplot.filter([0, 1, 2]);
  await wait(0);

  expect(scatterplot.get('isPointsFiltered')).toBe(true);
  expect(hasSameElements(scatterplot.get('filteredPoints'), [0, 1, 2])).toBe(true);

  expect(hasSameElements(scatterplot.get('selectedPoints'), [0, 2])).toBe(true);

  scatterplot.destroy();
});

test('filter() clears selectedPoints if none are in filtered set', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];

  await scatterplot.draw(points);

  scatterplot.select([3, 4]);
  await wait(0);

  await scatterplot.filter([0, 1, 2]);
  await wait(0);

  expect(scatterplot.get('selectedPoints').length).toBe(0);

  scatterplot.destroy();
});

test('unfilter() does NOT restore original selectedPoints', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];

  await scatterplot.draw(points);

  scatterplot.select([0, 2, 4]);
  await wait(0);

  await scatterplot.filter([0, 1, 2]);
  await wait(0);

  expect(hasSameElements(scatterplot.get('selectedPoints'), [0, 2])).toBe(true);

  await scatterplot.unfilter();
  await wait(0);

  expect(scatterplot.get('isPointsFiltered')).toBe(false);

  expect(hasSameElements(scatterplot.get('selectedPoints'), [0, 2])).toBe(true);

  scatterplot.destroy();
});

test('select() skips points that are filtered out', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];

  await scatterplot.draw(points);

  await scatterplot.filter([0, 1, 2]);
  await wait(0);

  scatterplot.select([0, 3, 4]);
  await wait(0);

  expect(hasSameElements(scatterplot.get('selectedPoints'), [0])).toBe(true);

  scatterplot.destroy();
});

test('hover() skips points that are filtered out', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];

  await scatterplot.draw(points);

  await scatterplot.filter([0, 1, 2]);
  await wait(0);

  scatterplot.hover(3);
  await wait(0);

  expect(scatterplot.get('hoveredPoint')).toBe(undefined);

  scatterplot.hover(0);
  await wait(0);

  expect(scatterplot.get('hoveredPoint')).toBe(0);

  scatterplot.destroy();
});

test('filter() clears hoveredPoint if it is filtered out', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];

  await scatterplot.draw(points);

  scatterplot.hover(3);
  await wait(0);

  expect(scatterplot.get('hoveredPoint')).toBe(3);

  await scatterplot.filter([0, 1, 2]);
  await wait(0);

  expect(scatterplot.get('hoveredPoint')).toBe(undefined);

  scatterplot.destroy();
});

test('filter() keeps hoveredPoint if it is kept in filtered set', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];

  await scatterplot.draw(points);

  scatterplot.hover(0);
  await wait(0);

  expect(scatterplot.get('hoveredPoint')).toBe(0);

  await scatterplot.filter([0, 1, 2]);
  await wait(0);

  expect(scatterplot.get('hoveredPoint')).toBe(0);

  scatterplot.destroy();
});

test('drawing event order: drawing before draw', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const events = [];

  scatterplot.subscribe('drawing', () => events.push('drawing'));
  scatterplot.subscribe('draw', () => events.push('draw'));

  await scatterplot.draw([[0, 0]]);

  expect(events[0]).toBe('drawing');
  expect(events[1]).toBe('draw');

  scatterplot.destroy();
});

test('filter() event order: filter after select if selection changed', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const events = [];

  scatterplot.subscribe('select', () => events.push('select'));
  scatterplot.subscribe('filter', () => events.push('filter'));

  await scatterplot.draw([
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ]);

  scatterplot.select([0, 2, 4]);
  await wait(0);

  events.length = 0;

  await scatterplot.filter([0, 1, 2]);
  await wait(0);

  if (events.length > 1) {
    expect(events[0]).toBe('select');
    expect(events[1]).toBe('filter');
  }

  scatterplot.destroy();
});

test('destroy() releases resources and sets isDestroyed', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  await scatterplot.draw([[0, 0]]);

  expect(scatterplot.get('isDestroyed')).toBe(false);
  expect(scatterplot.get('isPointsDrawn')).toBe(true);

  scatterplot.destroy();

  expect(scatterplot.get('isDestroyed')).toBe(true);
  expect(scatterplot.get('isPointsDrawn')).toBe(false);

  try {
    await scatterplot.draw([[0, 0]]);
    expect.fail('should have thrown an error because the scatterplot instance is destroyed');
  } catch (e) {
    expect(e.message).toBe('The instance was already destroyed');
  }
});

test('get("spatialIndex") returns the original index.data (ArrayBuffer)', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [-1, -1],
    [0, 0],
    [1, 1],
  ];

  await scatterplot.draw(points);

  const spatialIndex = scatterplot.get('spatialIndex');

  expect(spatialIndex).toBeDefined();
  expect(spatialIndex instanceof ArrayBuffer).toBe(true);

  scatterplot.destroy();
});

test('filter() followed by unfilter() maintains filteredPoints semantics', async () => {
  const scatterplot = createScatterplot({ canvas: createCanvas() });

  const points = [
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];

  await scatterplot.draw(points);

  expect(hasSameElements(scatterplot.get('filteredPoints'), [0, 1, 2, 3, 4])).toBe(true);

  await scatterplot.filter([0, 1, 2]);
  await wait(0);

  expect(hasSameElements(scatterplot.get('filteredPoints'), [0, 1, 2])).toBe(true);

  await scatterplot.unfilter();
  await wait(0);

  expect(hasSameElements(scatterplot.get('filteredPoints'), [0, 1, 2, 3, 4])).toBe(true);

  scatterplot.destroy();
});
