import '@babel/polyfill';
import { assert, expect, test } from 'vitest';
import { hasSameElements } from '@flekschas/utils';

import createScatterplot from '../src';

import { createCanvas, wait, getPixelSum } from './utils';

test('rendering consistency: filter() pixel output matches filteredPoints', async () => {
  const dim = 100;
  const scatterplot = createScatterplot({
    canvas: createCanvas(dim, dim),
    width: dim,
    height: dim,
    pointSize: 30,
    opacity: 1,
    pointColor: '#FFFFFF',
    backgroundColor: '#000000',
  });

  const points = [
    [-0.8, -0.8],
    [0.8, 0.8],
    [-0.8, 0.8],
    [0.8, -0.8],
  ];

  await scatterplot.draw(points);
  await wait(25);

  let img = scatterplot.export();
  let allPixels = getPixelSum(img, 0, dim, 0, dim);
  expect(allPixels).toBeGreaterThan(0);

  expect(hasSameElements(scatterplot.get('filteredPoints'), [0, 1, 2, 3])).toBe(true);

  await scatterplot.filter([0, 2]);
  await wait(25);

  expect(scatterplot.get('isPointsFiltered')).toBe(true);
  expect(hasSameElements(scatterplot.get('filteredPoints'), [0, 2])).toBe(true);

  img = scatterplot.export();
  const leftPixels = getPixelSum(img, 0, Math.floor(dim / 2), 0, dim);
  const rightPixels = getPixelSum(img, Math.floor(dim / 2), dim, 0, dim);

  expect(leftPixels).toBeGreaterThan(0);
  expect(rightPixels).toBe(0);

  await scatterplot.unfilter();
  await wait(25);

  expect(scatterplot.get('isPointsFiltered')).toBe(false);
  expect(hasSameElements(scatterplot.get('filteredPoints'), [0, 1, 2, 3])).toBe(true);

  img = scatterplot.export();
  const rightPixelsAfterUnfilter = getPixelSum(img, Math.floor(dim / 2), dim, 0, dim);
  expect(rightPixelsAfterUnfilter).toBeGreaterThan(0);

  scatterplot.destroy();
});

test('filter() + lassoSelect(): lasso cannot select filtered-out points', async () => {
  const { scaleLinear } = await import('d3-scale');

  const dim = 200;
  const scatterplot = createScatterplot({
    canvas: createCanvas(dim, dim),
    width: dim,
    height: dim,
    xScale: scaleLinear().domain([0, 100]),
    yScale: scaleLinear().domain([0, 100]),
  });

  const points = [
    [-0.8, -0.8],
    [0.8, 0.8],
    [0, 0],
    [-0.8, 0.8],
    [0.8, -0.8],
  ];

  await scatterplot.draw(points);

  let selectedPoints = [];
  scatterplot.subscribe('select', ({ points: newSelectedPoints }) => {
    selectedPoints = [...newSelectedPoints];
  });

  scatterplot.lassoSelect(
    [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ]
  );
  await wait(0);

  expect(hasSameElements(selectedPoints, [0, 1, 2, 3, 4])).toBe(true);

  await scatterplot.filter([0, 2]);
  await wait(0);

  expect(hasSameElements(scatterplot.get('selectedPoints'), [0, 2])).toBe(true);

  scatterplot.lassoSelect(
    [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ]
  );
  await wait(0);

  expect(hasSameElements(selectedPoints, [0, 2])).toBe(true);
  expect(selectedPoints.includes(1)).toBe(false);
  expect(selectedPoints.includes(3)).toBe(false);
  expect(selectedPoints.includes(4)).toBe(false);

  scatterplot.destroy();
});

test('unfilter(): all points become selectable via lasso after unfilter', async () => {
  const { scaleLinear } = await import('d3-scale');

  const dim = 200;
  const scatterplot = createScatterplot({
    canvas: createCanvas(dim, dim),
    width: dim,
    height: dim,
    xScale: scaleLinear().domain([0, 100]),
    yScale: scaleLinear().domain([0, 100]),
  });

  const points = [
    [-0.8, -0.8],
    [0.8, 0.8],
    [0, 0],
  ];

  await scatterplot.draw(points);

  let selectedPoints = [];
  scatterplot.subscribe('select', ({ points: newSelectedPoints }) => {
    selectedPoints = [...newSelectedPoints];
  });

  await scatterplot.filter([0]);
  await wait(0);

  scatterplot.lassoSelect(
    [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ]
  );
  await wait(0);

  expect(selectedPoints).toEqual([0]);

  await scatterplot.unfilter();
  await wait(0);

  scatterplot.lassoSelect(
    [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ]
  );
  await wait(0);

  expect(hasSameElements(selectedPoints, [0, 1, 2])).toBe(true);

  scatterplot.destroy();
});

test('combined states: selection + hover + filter + zoom, preventFilterReset keeps state', async () => {
  const dim = 200;
  const scatterplot = createScatterplot({
    canvas: createCanvas(dim, dim),
    width: dim,
    height: dim,
    pointSize: 5,
    opacity: 1,
  });

  const points = [
    [-0.9, -0.9],
    [0.9, 0.9],
    [0, 0],
    [-0.9, 0.9],
    [0.9, -0.9],
  ];

  await scatterplot.draw(points);
  await wait(25);

  let selectedPoints = [];
  let hoveredPoint;
  scatterplot.subscribe('select', ({ points: p }) => {
    selectedPoints = [...p];
  });
  scatterplot.subscribe('pointover', (p) => {
    hoveredPoint = p;
  });
  scatterplot.subscribe('pointout', () => {
    hoveredPoint = undefined;
  });

  scatterplot.select([0, 2]);
  scatterplot.hover(4);
  await wait(25);

  expect(hasSameElements(selectedPoints, [0, 2])).toBe(true);
  expect(hoveredPoint).toBe(4);

  await scatterplot.filter([0, 2, 4]);
  await wait(25);

  expect(hasSameElements(scatterplot.get('filteredPoints'), [0, 2, 4])).toBe(true);
  expect(hasSameElements(scatterplot.get('selectedPoints'), [0, 2])).toBe(true);
  expect(scatterplot.get('hoveredPoint')).toBe(4);

  await scatterplot.zoomToPoints([0, 2], { transition: false });
  await wait(25);

  expect(hasSameElements(scatterplot.get('selectedPoints'), [0, 2])).toBe(true);

  const pointsUpdated = [
    [-0.8, -0.8],
    [0.8, 0.8],
    [0.1, 0.1],
    [-0.8, 0.8],
    [0.8, -0.8],
  ];

  await scatterplot.draw(pointsUpdated, { preventFilterReset: true });
  await wait(25);

  expect(scatterplot.get('isPointsFiltered')).toBe(true);
  expect(hasSameElements(scatterplot.get('filteredPoints'), [0, 2, 4])).toBe(true);
  expect(hasSameElements(scatterplot.get('selectedPoints'), [0, 2])).toBe(true);

  scatterplot.destroy();
});

test('point connections: filtering updates connections to only filtered points', async () => {
  const dim = 200;
  const scatterplot = createScatterplot({
    canvas: createCanvas(dim, dim),
    width: dim,
    height: dim,
    showPointConnections: true,
    pointSize: 10,
    opacity: 1,
  });

  const points = [
    [-0.8, -0.8, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [0.8, 0.8, 2, 0, 0],
    [-0.8, 0.8, 3, 1, 1],
    [0.8, -0.8, 4, 1, 1],
  ];

  let connectionDrawCount = 0;
  scatterplot.subscribe('pointConnectionsDraw', () => {
    connectionDrawCount++;
  });

  await scatterplot.draw(points);
  await wait(50);

  expect(connectionDrawCount).toBe(1);

  await scatterplot.filter([0, 1, 2]);
  await wait(50);

  expect(connectionDrawCount).toBe(2);
  expect(hasSameElements(scatterplot.get('filteredPoints'), [0, 1, 2])).toBe(true);

  scatterplot.destroy();
});

test('spatial index + pointsInView consistency after draw()', async () => {
  const dim = 200;
  const scatterplot = createScatterplot({
    canvas: createCanvas(dim, dim),
    width: dim,
    height: dim,
  });

  const points1 = [
    [-0.9, -0.9],
    [0.9, 0.9],
  ];

  const points2 = [
    [-0.9, 0.9],
    [0.9, -0.9],
  ];

  await scatterplot.draw(points1);
  await wait(0);

  await scatterplot.zoomToArea({
    x: -1,
    y: -1,
    width: 0.5,
    height: 0.5,
  });
  await wait(0);

  expect(scatterplot.get('pointsInView')).toEqual([0]);

  await scatterplot.draw(points2);
  await wait(0);

  await scatterplot.zoomToArea({
    x: -1,
    y: -1,
    width: 0.5,
    height: 0.5,
  });
  await wait(0);

  expect(scatterplot.get('pointsInView').length).toBe(0);

  await scatterplot.zoomToArea({
    x: 0.5,
    y: -1,
    width: 0.5,
    height: 0.5,
  });
  await wait(0);

  expect(scatterplot.get('pointsInView')).toEqual([1]);

  scatterplot.destroy();
});

test('pointsInView respects filter state', async () => {
  const dim = 200;
  const scatterplot = createScatterplot({
    canvas: createCanvas(dim, dim),
    width: dim,
    height: dim,
  });

  const points = [
    [-0.8, -0.8],
    [0.8, 0.8],
    [-0.8, 0.8],
    [0.8, -0.8],
  ];

  await scatterplot.draw(points);
  await wait(0);

  expect(hasSameElements(scatterplot.get('pointsInView'), [0, 1, 2, 3])).toBe(true);

  await scatterplot.filter([0, 2]);
  await wait(0);

  expect(hasSameElements(scatterplot.get('pointsInView'), [0, 2])).toBe(true);

  await scatterplot.filter([1, 3]);
  await wait(0);

  expect(hasSameElements(scatterplot.get('pointsInView'), [1, 3])).toBe(true);

  await scatterplot.unfilter();
  await wait(0);

  expect(hasSameElements(scatterplot.get('pointsInView'), [0, 1, 2, 3])).toBe(true);

  scatterplot.destroy();
});
