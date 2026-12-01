const page = document.documentElement;
const url = new URL(location.href);
const chinese = ['zh', 'zh-CN'].includes(url.searchParams.get('lang'));
const t = (english, zh) => chinese ? zh : english;
page.lang = t('en', 'zh-CN');
const find = id => document.getElementById(id);
const percent = value => new Intl.NumberFormat(page.lang, { style: 'percent', maximumFractionDigits: 1 }).format(value);
const decimal = (value, maximumFractionDigits = 3) => new Intl.NumberFormat(page.lang, { maximumFractionDigits }).format(value);
const yesNo = value => value ? t('Yes', '是') : t('No', '否');
const project = document.body.dataset.project;
const specs = {
  'browser-agent-regression': {
    case: '/work/browser-agent-regression',
    description: t('Inspect the frozen calibration outcomes and independently scored checkpoints for each controlled browser task.', '按任务查看冻结校准结果和独立评分的浏览器检查点。'),
    source: 'https://github.com/AlbertXXuu/BrowserAgentRegression/blob/8e2f20454b8fe2adde2305d7e6a3d0cd3900583c/src/browser_agent_regression/assets/evidence/studio-v1.json',
    views: data => data.tasks.map(task => ({
      label: task.label,
      metrics: [
        [t('Reference pass rate', '参考通过率'), percent(task.baselineRate)],
        [t('Candidate pass rate', '候选通过率'), percent(task.candidateRate)],
        [t('First failed checkpoint', '首个失败检查点'), task.firstFailure],
      ],
      headers: [t('Checkpoint', '检查点'), t('Reference', '参考'), t('Candidate', '候选')],
      rows: task.checkpoints.map(item => [item.id, percent(item.referenceRate), percent(item.candidateRate)]),
    })),
  },
  physgauge: {
    case: '/work/physgauge',
    description: t('Inspect frozen collision calibration and the separate learned-dynamics study.', '查看冻结的碰撞校准结果与独立的动力学学习研究。'),
    source: 'https://github.com/AlbertXXuu/PhysGauge/blob/110df3b8dbd91f1a9c060512aedcd4e6faca87bf/src/physgauge/assets/evidence/studio-v1.json',
    views: ({ calibration, learnedStudy }) => [{
      label: t('Collision calibration', '碰撞校准'),
      metrics: [
        [t('Cases', '案例'), calibration.caseCount],
        [t('Recorded comparisons', '记录的比较'), calibration.recordCount],
        [t('Violations detected', '检出物理违规'), yesNo(calibration.violationsDetected)],
      ],
      headers: [t('Candidate', '样本'), t('Violation', '违规类型'), t('Physics detection', '物理指标检出率')],
      rows: calibration.rows.map(row => [row.name, row.violation, percent(row.physicsDetection)]),
    }, {
      label: t('Learned dynamics', '学习动力学'),
      metrics: [
        [t('Seeds', '种子'), learnedStudy.seedCount],
        [t('Mean partial error', '平均部分错误率'), percent(learnedStudy.partialErrorMean)],
        [t('Mean collision accuracy', '平均碰撞准确率'), percent(learnedStudy.collisionAccuracyMean)],
      ],
      headers: [t('Seed', '种子'), t('Classification', '判定'), t('Collision accuracy', '碰撞准确率'), t('Position RMSE', '位置均方根误差')],
      rows: learnedStudy.seeds.map(row => [row.seed, row.classification, percent(row.collisionAccuracy), decimal(row.positionRmse)]),
    }],
  },
  openmultimodallab: {
    case: '/work/openmultimodallab',
    description: t('Compare models across the same 102 synthetic tasks using the frozen v1.0.0 measurement report.', '用 v1.0.0 冻结报告比较两个模型在相同 102 个合成任务上的表现。'),
    source: 'https://github.com/AlbertXXuu/OpenMultimodalLab/tree/d56e339936a03a683b8aa0eac54063c436c3ad7d/docs/reports/v1.0.0-candidate',
    views: ({ runs, categories }) => runs.map(run => ({
      label: run.backend,
      metrics: [
        [t('Measurements', '测量次数'), run.measurement_attempts],
        [t('Mean score', '平均分'), decimal(run.mean_score)],
        [t('Median latency', '延迟中位数'), decimal(run.median_latency_ms, 2) + ' ms'],
      ],
      headers: [t('Category', '类别'), t('Tasks', '任务数'), t('Mean score', '平均分'), t('Median latency (ms)', '延迟中位数（ms）')],
      rows: categories.filter(row => row.backend === run.backend).map(row =>
        [row.category, row.unique_tasks, row.mean_score ? decimal(row.mean_score) : '—', decimal(row.median_latency_ms, 2)]),
    })),
  },
};

const spec = specs[project];
const language = find('language');
const change = new URL(url);
if (chinese) change.searchParams.delete('lang');
else change.searchParams.set('lang', 'zh-CN');
language.href = change.href;
language.textContent = t('简体中文', 'English');
language.lang = t('zh-CN', 'en');
language.hreflang = language.lang;
find('all-demos').textContent = t('All demos', '全部演示');
if (chinese) find('all-demos').href = '/?lang=zh#demos';
document.querySelector('.skip').textContent = t('Skip to content', '跳到内容');
document.querySelector('nav').setAttribute('aria-label', t('Demo navigation', '演示导航'));
const home = document.querySelector('[data-alvenx-home]');
home.setAttribute('aria-label', t('AlvenX, back to top', 'AlvenX，返回顶部'));
home.addEventListener('click', () => {
  if (window.scrollY === 0) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, left: window.scrollX, behavior: reduced ? 'instant' : 'smooth' });
});
find('description').textContent = spec.description;
find('project').href = spec.case + t('', '?lang=zh');
find('project').textContent = t('Project details', '项目详情');
find('source').href = spec.source;
find('source').textContent = t('Frozen source record', '冻结数据来源');

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function draw(view) {
  find('view-title').textContent = view.label;
  find('metrics').replaceChildren(...view.metrics.map(([name, value]) => {
    const pair = document.createElement('div');
    pair.append(element('dt', name), element('dd', value));
    return pair;
  }));
  const table = find('evidence');
  table.replaceChildren();
  const heading = table.createTHead().insertRow();
  for (const name of view.headers) {
    const cell = element('th', name);
    cell.scope = 'col';
    heading.append(cell);
  }
  const body = table.createTBody();
  for (const row of view.rows) {
    const tr = body.insertRow();
    const name = element('th', row[0]);
    name.scope = 'row';
    tr.append(name, ...row.slice(1).map(value => element('td', value)));
  }
  find('view').hidden = false;
}

try {
  const response = await fetch('./evidence.json');
  if (!response.ok) throw new Error('Evidence is unavailable');
  const views = spec.views(await response.json());
  const choices = find('choices');
  choices.setAttribute('aria-label', t('Choose evidence', '选择证据'));
  const buttons = views.map(view => {
    const button = element('button', view.label);
    button.type = 'button';
    button.className = 'ax-glass-action';
    button.setAttribute('aria-controls', 'view');
    return button;
  });
  function select(index, announce = true) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    draw(views[index]);
    if (announce) find('result').textContent = views[index].label;
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
  choices.replaceChildren(...buttons);
  select(0, false);
} catch {
  find('description').textContent = t('The evidence file could not load. The frozen source record is available below.', '证据文件暂时无法载入。可使用下方的冻结数据来源。');
}
