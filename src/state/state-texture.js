import { CATEGORICAL, CONTINUOUS, VALUE_ZW_DATA_TYPES } from '../constants.js';

const createStateTextureData = (newPoints, dataTypes = {}) => {
  const numNewPoints = newPoints.length;
  const stateTexRes = Math.max(2, Math.ceil(Math.sqrt(numNewPoints)));
  const stateTexEps = 0.5 / stateTexRes;
  const data = new Float32Array(stateTexRes ** 2 * 4);

  let zIsInts = true;
  let wIsInts = true;

  let k = 0;
  let z = 0;
  let w = 0;
  for (let i = 0; i < numNewPoints; ++i) {
    k = i * 4;

    data[k] = newPoints[i][0];
    data[k + 1] = newPoints[i][1];

    z = newPoints[i][2] || 0;
    w = newPoints[i][3] || 0;

    data[k + 2] = z;
    data[k + 3] = w;
    zIsInts &&= Number.isInteger(z);
    wIsInts &&= Number.isInteger(w);
  }

  let valueZDataType;
  let valueWDataType;

  if (dataTypes.z && VALUE_ZW_DATA_TYPES.includes(dataTypes.z)) {
    valueZDataType = dataTypes.z;
  } else {
    valueZDataType = zIsInts ? CATEGORICAL : CONTINUOUS;
  }

  if (dataTypes.w && VALUE_ZW_DATA_TYPES.includes(dataTypes.w)) {
    valueWDataType = dataTypes.w;
  } else {
    valueWDataType = wIsInts ? CATEGORICAL : CONTINUOUS;
  }

  return {
    data,
    stateTexRes,
    stateTexEps,
    valueZDataType,
    valueWDataType,
  };
};

const createStateTexture = (rendererRegl, newPoints, dataTypes = {}) => {
  const { data, stateTexRes, stateTexEps, valueZDataType, valueWDataType } =
    createStateTextureData(newPoints, dataTypes);

  const texture = rendererRegl.texture({
    data,
    shape: [stateTexRes, stateTexRes, 4],
    type: 'float',
  });

  return {
    texture,
    stateTexRes,
    stateTexEps,
    valueZDataType,
    valueWDataType,
  };
};

export { createStateTextureData, createStateTexture };
