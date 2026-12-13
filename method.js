import { ModelViewer } from './model-viewer.js';

const get = id => document.getElementById(id);

function createBench() {
  const viewer = new ModelViewer(get('door-model'), { orbit: false, yaw: -2.28, pitch: .46 });
  const explode = get('explode');
  // Vertex boundaries in door.bin.gz, including all seven cubes of each long link.
  const boundaries = [0, 488, 1120, 4536, 5168, 8584, 9216, 9704, 64096];
  const modules = [
    ['base', 'arm, size_units: [1,1,1]', 'Base block'],
    ['j1', 'joint, rotation_face: +z', 'Shoulder joint'],
    ['l1', 'arm, size_units: [7,1,1]', 'Upper link'],
    ['j2', 'joint, rotation_face: -z', 'Elbow joint'],
    ['l2', 'arm, size_units: [7,1,1]', 'Forearm link'],
    ['j3', 'joint, rotation_face: +z', 'Wrist joint'],
    ['elbow', 'arm, size_units: [1,1,1]', 'Tool adapter'],
    ['hand', 'tool, profile: parallel_gripper', 'Parallel gripper']
  ];
  const faces = ['+z,-z','+z,-z','+x,-x','-z,+z','+x,-x','+z,-z','+x,-x'];
  const tabs = [...document.querySelectorAll('.file-switch button')];
  function show(page, selected = page === 0 ? 2 : 0) {
    const mounted = page === 2;
    explode.hidden = mounted || !viewer.gl;
    if (mounted) {
      viewer.exploded = 0;
      viewer.explode(false);
      explode.setAttribute('aria-pressed', 'false');
      explode.textContent = 'Explode assembly';
    }
    viewer.select(mounted ? 'door-mount' : 'door');
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', i === page));
    const file = page === 2 ? 'mount.yaml' : 'robot_1.yaml';
    get('yaml-source').href = 'assets/outputs/door/' + file;
    get('yaml-source').textContent = file + ' ↗  /  ' + ['modules:', 'connections:', 'robots:'][page];
    get('dsl-note').textContent = [
      'Each arm is a block of the specified dimensions. A joint turns the parts attached to its rotation face.',
      'Each connection joins two faces. For example, base:+z meets j1:−z, placing the first joint on top of the base.',
      'The colored axes mark m1 on the left desk in the Door workspace. The compiler aligns the underside of the base (−z) with this frame. Select Mount again to replay.'
    ][page];
    const rows = [
      modules.map(([id, spec]) => '- {id: ' + id + ', type: ' + spec + '}'),
      faces.map((pair, i) => {
        const [a,b] = pair.split(',');
        return '- {a: "' + modules[i][0] + ':' + a + '", b: "' + modules[i+1][0] + ':' + b + '"}';
      }),
      ['  arm:\n    robot: robot\n    mounts:\n      base:\n        role: primary\n        robot_face: base:-z\n        mount: m1']
    ][page];
    get('yaml-lines').replaceChildren(...rows.map((text, i) => {
      const row = document.createElement('button');
      row.textContent = text;
      function select() {
        const last = page === 1 ? i+1 : i;
        viewer.highlight = [boundaries[i], boundaries[last+1]];
        viewer.schedule();
        get('part-name').textContent = page === 1 ? modules[i][0] + ' ↔ ' + modules[last][0] :
          page === 2 ? 'm1 → base' : modules[i][0] + ' · ' + modules[i][2];
        for (const item of row.parentNode.children) item.classList.toggle('active', item === row);
      }
      row.onpointerenter = row.onfocus = row.onclick = select;
      return row;
    }));
    get('yaml-lines').children[selected].click();
  }
  tabs.forEach((tab,i) => tab.onclick = () => show(i));
  viewer.onPick = vertex => {
    const index = boundaries.findIndex(end => vertex < end) - 1;
    if (index >= 0) show(0, index);
  };
  show(0);
  explode.onclick = () => {
    const on = explode.getAttribute('aria-pressed') !== 'true';
    explode.setAttribute('aria-pressed', on);
    explode.textContent = on ? 'Assemble arm' : 'Explode assembly';
    viewer.explode(on);
  };
}

export function createMethod(method) {
  createBench();
  const tabs = [...method.querySelectorAll('[role=tab]')];
  const panels = tabs.map(tab => get(tab.getAttribute('aria-controls')));
  const flow = [...get('flow').children];
  const replay = method.querySelector('.stations video');
  const evaluation = get('method-video');
  const viewer = new ModelViewer(get('trial-model'), {yaw: -1.89, pitch: .47});
  const messages = [
    'Start with a ceiling-mounted arm to follow the handle’s arc.',
    'Add a rigid offset so the wrist clears the door frame.',
    'Try a different elbow axis and add a tip link.',
    'Move to m2 and lengthen both links to reach the full arc.'
  ];
  const designs = ['m1 · two short links','m1 · wrist spacer','m1 · revised elbow + tip','m2 · two longer links'];
  const data = Promise.all(['trial-summary.json','controller.py.txt'].map(async file => {
    const response = await fetch('assets/outputs/lab/' + file);
    if (!response.ok) throw new Error(file);
    return file.endsWith('json') ? response.json() : response.text();
  })).catch(() => null);
  let timer, stage = 0, visible = false, generation = 0;
  const later = (fn, ms) => { timer = setTimeout(fn, ms); };
  function log(label, text) {
    const line = document.createElement('div');
    const tag = document.createElement('b');
    tag.textContent = label;
    line.append(tag, text);
    const events = get('events');
    events.append(line);
    if (events.children.length > 4) events.firstChild.remove();
  }
  async function loop(run) {
    const result = await data;
    if (generation !== run) return;
    get('events').replaceChildren();
    if (!result) {
      log('Files', 'Could not load the trial log or controller.');
      later(() => selectStage(3), 4000);
      return;
    }
    const [trials, source] = result;
    const lines = source.split('\n');
    const excerpts = [[39,42], [76,80], [81,84], [84,90]];
    function frame(i, step) {
      const t = trials[i];
      const success = t.stop_reason === 'success';
      flow.forEach((node,j) => node.classList.toggle('active', j === step));
      const next = () => step < 4 ? frame(i,step+1) : success ? selectStage(3) : frame(i+1,0);
      if (step === 0) {
        get('measurement').hidden = true;
        get('sim-label').textContent = success ? 'Final replay · 3×' : 'MuJoCo · trial ' + t.trial;
        replay.currentTime = 0;
        replay.hidden = !success;
        viewer.select(success ? 'lab' : 'trial-' + t.trial);
        get('typing').textContent = '';
        log('Agent · ' + t.trial, messages[i]);
      } else if (step === 1) {
        viewer.explode(true);
        log('Design', designs[i] + ' · module cost ' + t.module_cost);
      } else if (step === 2) {
        viewer.explode(false);
        const [first, last] = excerpts[i];
        const code = lines.slice(first-1,last).map(line => line.slice(8)).join('\n');
        let count = 0;
        function type() {
          count += 4;
          get('typing').textContent = code.slice(0,count);
          if (count < code.length) later(type, 24);
          else later(next, 450);
        }
        type();
        return;
      } else if (step === 3) {
        log('Simulator', 'reset("open_incubator") → ' + t.steps + ' steps');
        if (success) {
          replay.playbackRate = 3;
          replay.play().catch(() => {});
        }
      } else {
        const angle = t.door_hinge_position_rad;
        const meter = get('measurement');
        meter.hidden = false;
        meter.textContent = angle == null ? 'Stopped before motion' : (angle*180/Math.PI).toFixed(2) + '° / 60°';
        meter.style.setProperty('--angle', Math.min(100,angle*300/Math.PI) + '%');
        log('Feedback', t.stop_reason + ' · ' + (angle == null ? 'no hinge reading' : (angle*180/Math.PI).toFixed(2)+'°') + ' · reward ' + t.reward);
      }
      later(next, [1550,1150,0,success ? 7500 : 1200,2200][step]);
    }
    frame(0,0);
  }

  function evaluate(close) {
    evaluation.src = 'assets/media/lab' + (close ? '-close' : '') + '.mp4';
    evaluation.playbackRate = 2;
    get('playing').textContent = (close ? '02 / Close' : '01 / Open') + ' · 2×';
    evaluation.play().catch(() => {});
    later(() => close ? selectStage(0) : evaluate(true), close ? 13400 : 12000);
  }
  function selectStage(index) {
    clearTimeout(timer);
    generation++;
    stage = index;
    replay.pause();
    evaluation.pause();
    tabs.forEach((tab,i) => {
      tab.setAttribute('aria-selected', index === i);
      tab.tabIndex = index === i ? 0 : -1;
      panels[i].hidden = index !== i;
    });
    if (!visible) return;
    if (index < 2) later(() => selectStage(index+1), 9000);
    if (index === 2) loop(generation);
    if (index === 3) evaluate(false);
  }
  tabs.forEach((tab,i) => {
    tab.onclick = () => selectStage(i);
    tab.onkeydown = event => {
      const next = {ArrowLeft:(i+3)%4, ArrowRight:(i+1)%4, Home:0, End:3}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      selectStage(next);
      tabs[next].focus();
    };
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    selectStage(stage);
  }).observe(method.querySelector('.method-card'));
}
