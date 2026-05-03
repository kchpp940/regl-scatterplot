import createScatterplot from '../src';
import createMenu from './menu';
import { checkSupport } from './utils';

const canvas = document.querySelector('#canvas');

let points = { x: [], y: [], z: [], w: [] };
let numPoints = 10000;
let pointSize = 2;
let opacity = 0.33;
let selection = [];

const lassoMinDelay = 10;
const lassoMinDist = 2;
const showReticle = true;
const reticleColor = [1, 1, 0.878431373, 0.33];

const scatterplot = createScatterplot({
  canvas,
  lassoMinDelay,
  lassoMinDist,
  pointSize,
  showReticle,
  reticleColor,
  opacity,
  lassoOnLongPress: true,
  lassoType: 'brush',
});

checkSupport(scatterplot);

console.log(`Scatterplot v${scatterplot.get('version')}`);

const generatePoints = (length) => ({
  x: Array.from({ length }, () => -1 + Math.random() * 2),
  y: Array.from({ length }, () => -1 + Math.random() * 2),
  z: Array.from({ length }, () => Math.round(Math.random() * 2)),
  w: Array.from({ length }, () => Math.random()),
});

const setNumPoints = (newNumPoints) => {
  numPoints = newNumPoints;
  points = generatePoints(numPoints);
  scatterplot.draw(points);
  updateStateDisplay();
};

createMenu({ scatterplot, setNumPoints });

const colorsCat = ['#3a78aa', '#aa3a99', '#3aaa55'];
scatterplot.set({ colorBy: 'category', pointColor: colorsCat });

const stateDisplay = document.createElement('div');
stateDisplay.style.cssText = `
  position: absolute;
  z-index: 100;
  bottom: 1rem;
  right: 1rem;
  background: rgba(32, 32, 32, 0.95);
  border-radius: 0.5rem;
  padding: 1rem;
  width: 20rem;
  font-size: 0.85rem;
  color: #ccc;
  font-family: sans-serif;
  max-height: calc(100vh - 4rem);
  overflow-y: auto;
`;
document.body.appendChild(stateDisplay);

const updateStateDisplay = () => {
  const previewStats = scatterplot.get('filterPreviewStats');
  const isPreviewActive = scatterplot.get('isFilterPreviewActive');
  const isFiltered = scatterplot.get('isPointsFiltered');
  const filteredPoints = scatterplot.get('filteredPoints');
  const selectedPoints = scatterplot.get('selectedPoints');
  const hoveredPoint = scatterplot.get('hoveredPoint');

  stateDisplay.innerHTML = `
    <div style="margin-bottom: 0.75rem; padding-bottom: 0.75rem; border-bottom: 1px solid #444;">
      <div style="font-weight: bold; color: #fff; margin-bottom: 0.5rem;">📊 状态监控</div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.25rem;">
        <div>总点数:</div>
        <div style="color: #fff;">${numPoints.toLocaleString()}</div>
        <div>预览活跃:</div>
        <div style="color: ${isPreviewActive ? '#ff9800' : '#666'};">${isPreviewActive ? '✅ 活跃' : '❌ 不活跃'}</div>
        <div>已筛选:</div>
        <div style="color: ${isFiltered ? '#4caf50' : '#666'};">${isFiltered ? '✅ 已筛选' : '❌ 未筛选'}</div>
        <div>筛选点数:</div>
        <div style="color: #fff;">${isFiltered ? filteredPoints.length : 'N/A'}</div>
        <div>选区点数:</div>
        <div style="color: #fff;">${selectedPoints.length}</div>
        <div>高亮点:</div>
        <div style="color: #fff;">${hoveredPoint >= 0 ? hoveredPoint : '无'}</div>
      </div>
    </div>
    
    ${isPreviewActive && previewStats ? `
    <div style="margin-bottom: 0.75rem; padding-bottom: 0.75rem; border-bottom: 1px solid #444;">
      <div style="font-weight: bold; color: #ff9800; margin-bottom: 0.5rem;">🔍 筛选预览统计</div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.25rem;">
        <div>匹配点数:</div>
        <div style="color: #ff9800; font-weight: bold;">${previewStats.count.toLocaleString()}</div>
        <div>百分比:</div>
        <div style="color: #ff9800;">${(previewStats.percentage * 100).toFixed(1)}%</div>
      </div>
      <div style="margin-top: 0.5rem; font-size: 0.8rem;">
        <div style="color: #888; margin-bottom: 0.25rem;">可见范围:</div>
        <div>X: [${previewStats.bbox.x.toFixed(2)}, ${(previewStats.bbox.x + previewStats.bbox.width).toFixed(2)}]</div>
        <div>Y: [${previewStats.bbox.y.toFixed(2)}, ${(previewStats.bbox.y + previewStats.bbox.height).toFixed(2)}]</div>
      </div>
      ${previewStats.aggregations && Object.keys(previewStats.aggregations).length > 0 ? `
      <div style="margin-top: 0.5rem; font-size: 0.8rem;">
        <div style="color: #888; margin-bottom: 0.25rem;">聚合分布:</div>
        ${Object.entries(previewStats.aggregations).map(([field, agg]) => `
          <div style="margin-bottom: 0.25rem;">
            ${field.toUpperCase()}: ${agg.dataType === 'categorical' ? `${agg.bins.length} 类` : `${agg.min?.toFixed(2)} - ${agg.max?.toFixed(2)}`}
          </div>
        `).join('')}
      </div>
      ` : ''}
    </div>
    ` : ''}
    
    <div>
      <div style="font-weight: bold; color: #fff; margin-bottom: 0.5rem;">🎮 筛选预览控制</div>
      
      <div style="margin-bottom: 0.75rem;">
        <div style="color: #888; margin-bottom: 0.25rem;">X 轴范围筛选:</div>
        <div style="display: flex; gap: 0.5rem; align-items: center;">
          <input type="number" id="xMin" value="-1" step="0.1" style="width: 4rem; background: #222; border: 1px solid #444; color: #fff; padding: 0.25rem; border-radius: 0.25rem;">
          <span>-</span>
          <input type="number" id="xMax" value="1" step="0.1" style="width: 4rem; background: #222; border: 1px solid #444; color: #fff; padding: 0.25rem; border-radius: 0.25rem;">
          <label style="display: flex; align-items: center; gap: 0.25rem;">
            <input type="checkbox" id="enableXFilter">
            <span>启用</span>
          </label>
        </div>
      </div>
      
      <div style="margin-bottom: 0.75rem;">
        <div style="color: #888; margin-bottom: 0.25rem;">Y 轴范围筛选:</div>
        <div style="display: flex; gap: 0.5rem; align-items: center;">
          <input type="number" id="yMin" value="-1" step="0.1" style="width: 4rem; background: #222; border: 1px solid #444; color: #fff; padding: 0.25rem; border-radius: 0.25rem;">
          <span>-</span>
          <input type="number" id="yMax" value="1" step="0.1" style="width: 4rem; background: #222; border: 1px solid #444; color: #fff; padding: 0.25rem; border-radius: 0.25rem;">
          <label style="display: flex; align-items: center; gap: 0.25rem;">
            <input type="checkbox" id="enableYFilter">
            <span>启用</span>
          </label>
        </div>
      </div>
      
      <div style="margin-bottom: 0.75rem;">
        <div style="color: #888; margin-bottom: 0.25rem;">Z 分类筛选 (0, 1, 2):</div>
        <div style="display: flex; gap: 0.5rem;">
          <label style="display: flex; align-items: center; gap: 0.25rem;">
            <input type="checkbox" id="z0" checked>
            <span>0</span>
          </label>
          <label style="display: flex; align-items: center; gap: 0.25rem;">
            <input type="checkbox" id="z1" checked>
            <span>1</span>
          </label>
          <label style="display: flex; align-items: center; gap: 0.25rem;">
            <input type="checkbox" id="z2" checked>
            <span>2</span>
          </label>
        </div>
      </div>
      
      <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 1rem;">
        <button id="previewBtn" style="background: #2196f3; color: #fff; border: 0; padding: 0.5rem 1rem; border-radius: 0.25rem; cursor: pointer; font-weight: bold;">
          🔍 预览筛选
        </button>
        <button id="applyBtn" style="background: #4caf50; color: #fff; border: 0; padding: 0.5rem 1rem; border-radius: 0.25rem; cursor: pointer; font-weight: bold; display: none;">
          ✅ 确认应用
        </button>
        <button id="cancelBtn" style="background: #f44336; color: #fff; border: 0; padding: 0.5rem 1rem; border-radius: 0.25rem; cursor: pointer; font-weight: bold; display: none;">
          ❌ 取消预览
        </button>
        <button id="unfilterBtn" style="background: #9c27b0; color: #fff; border: 0; padding: 0.5rem 1rem; border-radius: 0.25rem; cursor: pointer; font-weight: bold;">
          🔄 清除筛选
        </button>
      </div>
    </div>
  `;

  const previewBtn = document.getElementById('previewBtn');
  const applyBtn = document.getElementById('applyBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  const unfilterBtn = document.getElementById('unfilterBtn');

  if (isPreviewActive) {
    previewBtn.style.display = 'none';
    applyBtn.style.display = 'inline-block';
    cancelBtn.style.display = 'inline-block';
  } else {
    previewBtn.style.display = 'inline-block';
    applyBtn.style.display = 'none';
    cancelBtn.style.display = 'none';
  }

  previewBtn?.addEventListener('click', runPreview);
  applyBtn?.addEventListener('click', applyPreview);
  cancelBtn?.addEventListener('click', cancelPreview);
  unfilterBtn?.addEventListener('click', () => {
    scatterplot.unfilter();
    updateStateDisplay();
  });
};

const buildConditions = () => {
  const conditions = [];

  const enableXFilter = document.getElementById('enableXFilter')?.checked;
  if (enableXFilter) {
    const xMin = parseFloat(document.getElementById('xMin')?.value || '-1');
    const xMax = parseFloat(document.getElementById('xMax')?.value || '1');
    conditions.push({ field: 'x', type: 'range', min: xMin, max: xMax });
  }

  const enableYFilter = document.getElementById('enableYFilter')?.checked;
  if (enableYFilter) {
    const yMin = parseFloat(document.getElementById('yMin')?.value || '-1');
    const yMax = parseFloat(document.getElementById('yMax')?.value || '1');
    conditions.push({ field: 'y', type: 'range', min: yMin, max: yMax });
  }

  const z0 = document.getElementById('z0')?.checked;
  const z1 = document.getElementById('z1')?.checked;
  const z2 = document.getElementById('z2')?.checked;

  const includeZ = [];
  if (z0) includeZ.push(0);
  if (z1) includeZ.push(1);
  if (z2) includeZ.push(2);

  if (includeZ.length < 3 && includeZ.length > 0) {
    conditions.push({ field: 'z', type: 'include', values: includeZ });
  }

  return conditions;
};

const runPreview = async () => {
  const conditions = buildConditions();
  console.log('运行筛选预览，条件:', conditions);

  if (conditions.length === 0) {
    alert('请至少启用一个筛选条件');
    return;
  }

  const startTime = performance.now();
  const result = await scatterplot.filterPreview(conditions);
  const endTime = performance.now();

  console.log(`筛选预览完成，耗时: ${(endTime - startTime).toFixed(2)}ms`);
  console.log('匹配点数:', result.indices.length);
  console.log('统计信息:', result.stats);

  updateStateDisplay();
};

const applyPreview = async () => {
  console.log('应用筛选预览...');

  const startTime = performance.now();
  const result = await scatterplot.applyFilterPreview();
  const endTime = performance.now();

  console.log(`筛选应用完成，耗时: ${(endTime - startTime).toFixed(2)}ms`);
  console.log('筛选点数:', result.indices.length);

  updateStateDisplay();
};

const cancelPreview = () => {
  console.log('取消筛选预览...');
  const wasActive = scatterplot.cancelFilterPreview();
  console.log('是否有活跃预览被取消:', wasActive);
  updateStateDisplay();
};

scatterplot.subscribe('filterPreview', (event) => {
  console.log('📡 收到 filterPreview 事件:', event);
  console.log(' - 匹配点数:', event.indices.length);
  console.log(' - 条件数量:', event.conditions.length);
  console.log(' - 当前筛选状态:', scatterplot.get('isPointsFiltered'));
});

scatterplot.subscribe('filterCancel', () => {
  console.log('📡 收到 filterCancel 事件');
  console.log(' - 当前筛选状态:', scatterplot.get('isPointsFiltered'));
});

scatterplot.subscribe('filterApply', (event) => {
  console.log('📡 收到 filterApply 事件:', event);
  console.log(' - 筛选点数:', event.points.length);
  console.log(' - 当前筛选状态:', scatterplot.get('isPointsFiltered'));
});

scatterplot.subscribe('select', ({ points: selectedPoints }) => {
  selection = selectedPoints;
  console.log('📡 收到 select 事件，选区点数:', selectedPoints.length);
  updateStateDisplay();
});

scatterplot.subscribe('filter', ({ points: filteredPoints }) => {
  console.log('📡 收到 filter 事件，筛选点数:', filteredPoints.length);
  updateStateDisplay();
});

scatterplot.subscribe('unfilter', () => {
  console.log('📡 收到 unfilter 事件');
  updateStateDisplay();
});

scatterplot.subscribe('pointover', (pointId) => {
  console.log('📡 收到 pointover 事件，高亮点:', pointId);
  updateStateDisplay();
});

scatterplot.subscribe('pointout', (pointId) => {
  console.log('📡 收到 pointout 事件，离开点:', pointId);
  updateStateDisplay();
});

setNumPoints(numPoints);
