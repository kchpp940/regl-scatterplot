import '@babel/polyfill';
import { expect, test, describe, beforeEach, afterEach } from 'vitest';
import { hasSameElements } from '@flekschas/utils';

import createScatterplot, { createSpatialIndex } from '../src';

import { createCanvas, wait } from './utils';

const EPS = 1e-7;

describe('Invariants - Critical Behavior Checks', () => {
  let scatterplot;
  let canvas;

  beforeEach(() => {
    canvas = createCanvas(200, 200);
    scatterplot = createScatterplot({
      canvas,
      width: 200,
      height: 200,
    });
  });

  afterEach(() => {
    scatterplot.destroy();
  });

  describe('1. draw 后空间索引随数据同步更新', () => {
    test('多次 draw 后 spatialIndex 与数据保持同步', async () => {
      const points1 = [
        [-1, -1],
        [1, 1],
      ];
      const points2 = [
        [0, 0],
        [0.5, 0.5],
        [-0.5, -0.5],
      ];

      await scatterplot.draw(points1);

      let spatialIndexData = scatterplot.get('spatialIndex');
      expect(spatialIndexData).toBeDefined();
      expect(spatialIndexData instanceof ArrayBuffer).toBe(true);

      const KdbushClass = await import('../src/kdbush-class.js').then(m => m.default);
      const KDBush = KdbushClass();
      let index = KDBush.from(spatialIndexData);
      expect(index.numItems).toBe(2);

      let pointsInView = scatterplot.get('pointsInView');
      expect(pointsInView.length).toBe(2);

      await scatterplot.draw(points2);

      spatialIndexData = scatterplot.get('spatialIndex');
      index = KDBush.from(spatialIndexData);
      expect(index.numItems).toBe(3);

      pointsInView = scatterplot.get('pointsInView');
      expect(pointsInView.length).toBe(3);

      const storedPoints = scatterplot.get('points');
      expect(storedPoints.length).toBe(3);
      for (let i = 0; i < points2.length; i++) {
        expect(storedPoints[i][0]).toBeCloseTo(points2[i][0], EPS);
        expect(storedPoints[i][1]).toBeCloseTo(points2[i][1], EPS);
      }
    });

    test('spatialIndex 可通过 KDBush.from 反序列化复用', async () => {
      const points = [
        [-1, -1],
        [0, 0],
        [1, 1],
        [-1, 1],
        [1, -1],
      ];

      await scatterplot.draw(points);

      const spatialIndexData = scatterplot.get('spatialIndex');
      expect(spatialIndexData).toBeDefined();
      expect(spatialIndexData instanceof ArrayBuffer).toBe(true);

      const KdbushClass = await import('../src/kdbush-class.js').then(m => m.default);
      const KDBush = KdbushClass();
      const rebuiltIndex = KDBush.from(spatialIndexData);

      expect(rebuiltIndex).toBeDefined();
      expect(rebuiltIndex.numItems).toBe(points.length);

      const pointsInRange = rebuiltIndex.range(-0.5, -0.5, 0.5, 0.5);
      expect(pointsInRange).toContain(1);
    });

    test('createSpatialIndex 创建的索引可复用', async () => {
      const pointsData = {
        x: [-1, 1, 0, -1, 1],
        y: [1, 1, 0, -1, -1],
        z: [0.2, 0.4, 0.6, 0.8, 1],
      };

      const spatialIndex = await createSpatialIndex(pointsData);

      const scatterplot2 = createScatterplot({ canvas: createCanvas() });
      await scatterplot2.draw(pointsData, { spatialIndex });

      const retrievedIndex = scatterplot2.get('spatialIndex');
      expect(retrievedIndex).toBeDefined();
      expect(retrievedIndex instanceof ArrayBuffer).toBe(true);

      const KdbushClass = await import('../src/kdbush-class.js').then(m => m.default);
      const KDBush = KdbushClass();
      const index = KDBush.from(retrievedIndex);
      expect(index.numItems).toBe(5);

      scatterplot2.destroy();
    });
  });

  describe('2. filter/unfilter 不破坏交互状态约束', () => {
    test('filter 后无法选择被筛选掉的点', async () => {
      const points = [
        [0, 0],
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ];

      await scatterplot.draw(points);
      await scatterplot.filter([1, 3]);
      await wait(0);

      let selectedPoints = [];
      scatterplot.subscribe('select', ({ points: newSelected }) => {
        selectedPoints = [...newSelected];
      });

      scatterplot.select([0, 2, 4]);
      await wait(0);

      expect(selectedPoints.length).toBe(0);
      expect(scatterplot.get('selectedPoints').length).toBe(0);

      scatterplot.select([1, 3]);
      await wait(0);

      expect(selectedPoints.length).toBe(2);
      expect(selectedPoints).toEqual([1, 3]);
      expect(scatterplot.get('selectedPoints')).toEqual([1, 3]);
    });

    test('filter 后无法悬停被筛选掉的点', async () => {
      const points = [
        [0, 0],
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ];

      await scatterplot.draw(points);
      await scatterplot.filter([1, 3]);
      await wait(0);

      let hoveredPoint;
      scatterplot.subscribe('pointover', (point) => {
        hoveredPoint = point;
      });
      scatterplot.subscribe('pointout', () => {
        hoveredPoint = undefined;
      });

      scatterplot.hover(0);
      await wait(0);

      expect(hoveredPoint).toBeUndefined();
      expect(scatterplot.get('hoveredPoint')).toBeUndefined();

      scatterplot.hover(1);
      await wait(0);

      expect(hoveredPoint).toBe(1);
      expect(scatterplot.get('hoveredPoint')).toBe(1);
    });

    test('filter 时自动清除被筛选掉的点的选择状态', async () => {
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

      expect(scatterplot.get('selectedPoints').length).toBe(3);

      await scatterplot.filter([1, 3]);
      await wait(0);

      expect(scatterplot.get('selectedPoints').length).toBe(0);
    });

    test('filter 时自动清除被筛选掉的点的悬停状态', async () => {
      const points = [
        [0, 0],
        [1, 1],
        [1, -1],
      ];

      await scatterplot.draw(points);

      scatterplot.hover(0);
      await wait(0);

      expect(scatterplot.get('hoveredPoint')).toBe(0);

      await scatterplot.filter([1, 2]);
      await wait(0);

      expect(scatterplot.get('hoveredPoint')).toBeUndefined();
    });

    test('preventFilterReset 重绘保持筛选状态', async () => {
      const points = [
        [0, 0],
        [1, 1],
        [-1, -1],
      ];
      const newPoints = [
        [0.1, 0.1],
        [1.1, 1.1],
        [-1.1, -1.1],
      ];

      await scatterplot.draw(points);
      await scatterplot.filter([0, 1]);
      await wait(0);

      expect(scatterplot.get('isPointsFiltered')).toBe(true);
      expect(scatterplot.get('pointsInView').length).toBe(2);

      await scatterplot.draw(newPoints, { preventFilterReset: true });
      await wait(0);

      expect(scatterplot.get('isPointsFiltered')).toBe(true);
      const filteredPoints = scatterplot.get('filteredPoints');
      expect(hasSameElements(filteredPoints, [0, 1])).toBe(true);
    });
  });

  describe('3. 关键事件顺序稳定', () => {
    test('draw 事件顺序: drawing -> draw', async () => {
      const points = [[0, 0]];
      const eventSequence = [];

      scatterplot.subscribe('drawing', () => {
        eventSequence.push('drawing');
      });
      scatterplot.subscribe('draw', () => {
        eventSequence.push('draw');
      });

      await new Promise((resolve) => {
        scatterplot.subscribe('init', resolve, 1);
      });

      eventSequence.length = 0;
      await scatterplot.draw(points);

      const drawingIndex = eventSequence.indexOf('drawing');
      const drawIndex = eventSequence.indexOf('draw');

      expect(drawingIndex).toBeGreaterThanOrEqual(0);
      expect(drawIndex).toBeGreaterThanOrEqual(0);
      expect(drawingIndex).toBeLessThan(drawIndex);
    });

    test('filter 事件在操作后触发且数据正确', async () => {
      const points = [
        [0, 0],
        [1, 1],
        [-1, -1],
      ];
      const eventSequence = [];

      await scatterplot.draw(points);
      await wait(0);

      scatterplot.subscribe('filter', ({ points: filtered }) => {
        eventSequence.push({ event: 'filter', points: [...filtered] });
      });

      await scatterplot.filter([0, 1]);
      await wait(50);

      expect(eventSequence.length).toBeGreaterThanOrEqual(1);
      expect(eventSequence[0].event).toBe('filter');
      expect(hasSameElements(eventSequence[0].points, [0, 1])).toBe(true);
    });

    test('unfilter 事件在操作后触发', async () => {
      const points = [
        [0, 0],
        [1, 1],
        [-1, -1],
      ];
      const eventSequence = [];

      await scatterplot.draw(points);
      await scatterplot.filter([0, 1]);
      await wait(0);

      scatterplot.subscribe('unfilter', () => {
        eventSequence.push('unfilter');
      });

      await scatterplot.unfilter();
      await wait(50);

      expect(eventSequence.length).toBeGreaterThanOrEqual(1);
      expect(eventSequence[0]).toBe('unfilter');
    });

    test('transition 事件顺序: transitionStart -> transitionEnd', async () => {
      const points1 = [[0, 0]];
      const points2 = [[1, 1]];
      const eventSequence = [];

      await scatterplot.draw(points1);

      scatterplot.subscribe('transitionStart', () => {
        eventSequence.push('transitionStart');
      });
      scatterplot.subscribe('transitionEnd', () => {
        eventSequence.push('transitionEnd');
      });

      await scatterplot.draw(points2, {
        transition: true,
        transitionDuration: 50,
      });

      expect(eventSequence.length).toBe(2);
      expect(eventSequence[0]).toBe('transitionStart');
      expect(eventSequence[1]).toBe('transitionEnd');
    });
  });

  describe('4. 综合场景不变量', () => {
    test('filter/select/hover 交互状态联动正确', async () => {
      const points = [
        [0, 0],
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ];

      await scatterplot.draw(points);

      scatterplot.select([0, 4]);
      scatterplot.hover(2);
      await wait(0);
      expect(scatterplot.get('selectedPoints')).toEqual([0, 4]);
      expect(scatterplot.get('hoveredPoint')).toBe(2);

      await scatterplot.filter([1, 3]);
      await wait(0);

      expect(scatterplot.get('selectedPoints').length).toBe(0);
      expect(scatterplot.get('hoveredPoint')).toBeUndefined();
      expect(scatterplot.get('isPointsFiltered')).toBe(true);

      await scatterplot.unfilter();
      await wait(0);

      expect(scatterplot.get('isPointsFiltered')).toBe(false);
      expect(scatterplot.get('pointsInView').length).toBe(5);

      scatterplot.select([0, 2, 4]);
      await wait(0);
      expect(scatterplot.get('selectedPoints')).toEqual([0, 2, 4]);
    });
  });
});
