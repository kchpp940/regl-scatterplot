const indexToStateTexCoord = (index, stateTexRes) => {
  const stateTexEps = 0.5 / stateTexRes;
  return [
    (index % stateTexRes) / stateTexRes + stateTexEps,
    Math.floor(index / stateTexRes) / stateTexRes + stateTexEps,
  ];
};

const createPointIndex = (numPoints, stateTexRes) => {
  const index = new Float32Array(numPoints * 2);

  let j = 0;
  for (let i = 0; i < numPoints; ++i) {
    const texCoord = indexToStateTexCoord(i, stateTexRes);
    index[j] = texCoord[0];
    index[j + 1] = texCoord[1];
    j += 2;
  }

  return index;
};

const createFilteredPointIndex = (filteredPoints, stateTexRes) => {
  const filteredPointsBuffer = [];

  for (const pointIdx of filteredPoints) {
    filteredPointsBuffer.push.apply(
      filteredPointsBuffer,
      indexToStateTexCoord(pointIdx, stateTexRes),
    );
  }

  return filteredPointsBuffer;
};

export { indexToStateTexCoord, createPointIndex, createFilteredPointIndex };
