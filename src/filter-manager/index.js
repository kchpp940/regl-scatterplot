import { identity, throttleAndDebounce } from '@flekschas/utils';
import {
  DEFAULT_FILTER_BATCH_SIZE,
  DEFAULT_FILTER_DEBOUNCE_TIME,
  FILTER_FIELD_X,
  FILTER_FIELD_Y,
  FILTER_FIELD_Z,
  FILTER_FIELD_W,
  FILTER_TYPE_RANGE,
  FILTER_TYPE_INCLUDE,
  FILTER_TYPE_EXCLUDE,
} from '../constants.js';

const noop = () => {};

export const createFilterManager = (options = {}) => {
  const {
    batchSize = DEFAULT_FILTER_BATCH_SIZE,
    debounceTime = DEFAULT_FILTER_DEBOUNCE_TIME,
    pubSub = null,
    getPoints = noop,
    getValueZDataType = () => 'categorical',
    getValueWDataType = () => 'categorical',
  } = options;

  let points = [];
  let numPoints = 0;
  let isProcessing = false;
  let processingCancelled = false;

  let currentFilterConditions = [];
  let previewFilteredIndices = [];
  let previewActive = false;

  let dataStats = {
    x: { min: 0, max: 0, range: 0 },
    y: { min: 0, max: 0, range: 0 },
    z: { min: 0, max: 0, range: 0, categories: new Map() },
    w: { min: 0, max: 0, range: 0, categories: new Map() },
  };

  let zDataType = 'categorical';
  let wDataType = 'categorical';

  const setDataStats = (newPoints, options = {}) => {
    points = newPoints;
    numPoints = newPoints.length;

    if (numPoints === 0) {
      dataStats = {
        x: { min: 0, max: 0, range: 0 },
        y: { min: 0, max: 0, range: 0 },
        z: { min: 0, max: 0, range: 0, categories: new Map() },
        w: { min: 0, max: 0, range: 0, categories: new Map() },
      };
      return;
    }

    zDataType = options.zDataType || 'categorical';
    wDataType = options.wDataType || 'categorical';

    let xMin = Number.POSITIVE_INFINITY;
    let xMax = Number.NEGATIVE_INFINITY;
    let yMin = Number.POSITIVE_INFINITY;
    let yMax = Number.NEGATIVE_INFINITY;
    let zMin = Number.POSITIVE_INFINITY;
    let zMax = Number.NEGATIVE_INFINITY;
    let wMin = Number.POSITIVE_INFINITY;
    let wMax = Number.NEGATIVE_INFINITY;

    const zCategories = new Map();
    const wCategories = new Map();

    for (let i = 0; i < numPoints; i++) {
      const pt = newPoints[i];
      const x = pt[0];
      const y = pt[1];
      const z = pt[2] ?? 0;
      const w = pt[3] ?? 0;

      xMin = Math.min(xMin, x);
      xMax = Math.max(xMax, x);
      yMin = Math.min(yMin, y);
      yMax = Math.max(yMax, y);
      zMin = Math.min(zMin, z);
      zMax = Math.max(zMax, z);
      wMin = Math.min(wMin, w);
      wMax = Math.max(wMax, w);

      if (zDataType === 'categorical') {
        zCategories.set(z, (zCategories.get(z) || 0) + 1);
      }
      if (wDataType === 'categorical') {
        wCategories.set(w, (wCategories.get(w) || 0) + 1);
      }
    }

    dataStats = {
      x: { min: xMin, max: xMax, range: xMax - xMin },
      y: { min: yMin, max: yMax, range: yMax - yMin },
      z: {
        min: zMin,
        max: zMax,
        range: zMax - zMin,
        categories: zCategories,
      },
      w: {
        min: wMin,
        max: wMax,
        range: wMax - wMin,
        categories: wCategories,
      },
    };
  };

  const getFieldValue = (point, field) => {
    switch (field) {
      case FILTER_FIELD_X:
        return point[0];
      case FILTER_FIELD_Y:
        return point[1];
      case FILTER_FIELD_Z:
        return point[2] ?? 0;
      case FILTER_FIELD_W:
        return point[3] ?? 0;
      default:
        return 0;
    }
  };

  const matchesCondition = (point, condition) => {
    const { field, type, value, values, min, max, include = true } = condition;
    const fieldValue = getFieldValue(point, field);

    if (type === FILTER_TYPE_RANGE) {
      const inRange = fieldValue >= min && fieldValue <= max;
      return include ? inRange : !inRange;
    }

    if (type === FILTER_TYPE_INCLUDE) {
      const targetValues = values || [value];
      return targetValues.includes(fieldValue);
    }

    if (type === FILTER_TYPE_EXCLUDE) {
      const targetValues = values || [value];
      return !targetValues.includes(fieldValue);
    }

    return true;
  };

  const matchesAllConditions = (point, conditions) => {
    for (const condition of conditions) {
      if (!matchesCondition(point, condition)) {
        return false;
      }
    }
    return true;
  };

  const computeBBox = (indices) => {
    if (indices.length === 0) {
      return { x: 0, y: 0, width: 0, height: 0 };
    }

    let xMin = Number.POSITIVE_INFINITY;
    let xMax = Number.NEGATIVE_INFINITY;
    let yMin = Number.POSITIVE_INFINITY;
    let yMax = Number.NEGATIVE_INFINITY;

    for (const idx of indices) {
      const pt = points[idx];
      xMin = Math.min(xMin, pt[0]);
      xMax = Math.max(xMax, pt[0]);
      yMin = Math.min(yMin, pt[1]);
      yMax = Math.max(yMax, pt[1]);
    }

    return {
      x: xMin,
      y: yMin,
      width: xMax - xMin,
      height: yMax - yMin,
    };
  };

  const computePreviewStats = (indices) => {
    if (indices.length === 0) {
      return {
        count: 0,
        percentage: 0,
        bbox: { x: 0, y: 0, width: 0, height: 0 },
        aggregations: {},
        currentConditions: [...currentFilterConditions],
      };
    }

    const bbox = computeBBox(indices);

    return {
      count: indices.length,
      percentage: indices.length / Math.max(numPoints, 1),
      bbox,
      aggregations: {},
      currentConditions: [...currentFilterConditions],
    };
  };

  const processFilterBatchAsync = async (conditions, startIdx, result) => {
    const endIdx = Math.min(startIdx + batchSize, numPoints);

    for (let i = startIdx; i < endIdx; i++) {
      if (processingCancelled) {
        return false;
      }
      if (matchesAllConditions(points[i], conditions)) {
        result.push(i);
      }
    }

    return endIdx < numPoints;
  };

  const filterAsync = async (conditions) => {
    if (isProcessing) {
      processingCancelled = true;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    isProcessing = true;
    processingCancelled = false;

    const result = [];
    let hasMore = true;
    let currentIdx = 0;

    while (hasMore && !processingCancelled) {
      hasMore = await processFilterBatchAsync(conditions, currentIdx, result);
      currentIdx += batchSize;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    isProcessing = false;

    if (processingCancelled) {
      return null;
    }

    return result;
  };

  const filterSync = (conditions) => {
    const result = [];
    for (let i = 0; i < numPoints; i++) {
      if (matchesAllConditions(points[i], conditions)) {
        result.push(i);
      }
    }
    return result;
  };

  const setFilterConditions = async (conditions, options = {}) => {
    const { useAsync = numPoints > 10000 } = options;

    currentFilterConditions = Array.isArray(conditions) ? conditions : [conditions];

    let filteredIndices;
    if (currentFilterConditions.length === 0) {
      filteredIndices = Array.from({ length: numPoints }, (_, i) => i);
    } else if (useAsync) {
      filteredIndices = await filterAsync(currentFilterConditions);
      if (filteredIndices === null) {
        return null;
      }
    } else {
      filteredIndices = filterSync(currentFilterConditions);
    }

    previewFilteredIndices = filteredIndices;
    previewActive = true;

    const stats = computePreviewStats(filteredIndices);

    if (pubSub) {
      pubSub.publish('filterPreview', {
        indices: filteredIndices,
        stats,
        conditions: currentFilterConditions,
      });
    }

    return {
      indices: filteredIndices,
      stats,
      conditions: currentFilterConditions,
    };
  };

  const throttledSetFilterConditions = throttleAndDebounce(
    setFilterConditions,
    debounceTime,
    debounceTime
  );

  const preview = async (conditions, options = {}) => {
    const { debounce = false } = options;
    if (debounce) {
      return throttledSetFilterConditions(conditions, options);
    }
    return setFilterConditions(conditions, options);
  };

  const apply = () => {
    if (!previewActive) {
      return { indices: [], stats: null };
    }

    const indices = [...previewFilteredIndices];
    const stats = computePreviewStats(indices);
    const conditions = [...currentFilterConditions];

    previewActive = false;
    currentFilterConditions = [];
    previewFilteredIndices = [];

    if (pubSub) {
      pubSub.publish('filterApply', {
        points: indices,
        stats,
      });
    }

    return {
      indices,
      stats,
      conditions,
    };
  };

  const cancel = (options = {}) => {
    const wasActive = previewActive;
    processingCancelled = true;
    currentFilterConditions = [];
    previewFilteredIndices = [];
    previewActive = false;

    if (pubSub && !options.preventEvent) {
      pubSub.publish('filterCancel');
    }

    return wasActive;
  };

  const getPreviewStats = () => {
    if (!previewActive) return null;
    return computePreviewStats(previewFilteredIndices);
  };

  const isPreviewActive = () => previewActive;

  const updateStats = () => {
    const currentPoints = getPoints() || points;
    const zDT = getValueZDataType() || 'categorical';
    const wDT = getValueWDataType() || 'categorical';
    setDataStats(currentPoints, { zDataType: zDT, wDataType: wDT });
  };

  return {
    setDataStats,
    preview,
    apply,
    cancel,
    getPreviewStats,
    isPreviewActive,
    updateStats,
  };
};

export default createFilterManager;
