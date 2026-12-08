const fs = require('fs');
const path = require('path');

const baseDir = __dirname;
const themeCss = fs.readFileSync(path.join(baseDir, '_theme.css'), 'utf8');
const engineJs = fs.readFileSync(path.join(baseDir, '_engine.js'), 'utf8');

const modules = [
  {
    dir: 'RTD_Temperature_Signal_Conditioning',
    tab: 'rtd',
    title: 'Exp 4.1: RTD Temperature Signal Conditioning — Marine Instrumentation',
  },
  {
    dir: 'Current_Loop_Pressure_Monitoring',
    tab: 'press',
    title: 'Exp 4.2: 4–20 mA Current-Loop Pressure Monitoring — Marine Instrumentation',
  },
  {
    dir: 'Vibration_Bearing_Monitoring',
    tab: 'vib',
    title: 'Exp 4.3: Vibration Bearing Monitoring — Marine Instrumentation',
  },
];

function pageHtml(title, tab) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<title>${title}</title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<link rel="stylesheet" href="css/style.css">
</head>
<body>

<header>
  <div class="brand">
    <span class="mark">Marine Engine Monitoring</span>
    <h1>Sensor Interface &amp; Signal Conditioning</h1>
  </div>
  <div class="meta">Experiment 4 &nbsp;&middot;&nbsp; Marine Instrumentation</div>
</header>

<section id="stage">
  <div id="canvas-host"><canvas id="canvas3d"></canvas></div>
  <div class="blueprint-grid"></div>
  <div class="vignette"></div>
  <i class="cross tl"></i><i class="cross tr"></i><i class="cross bl"></i><i class="cross br"></i>

  <div class="overlay tl">
    <div class="readout"><span class="k">Module</span><span class="v" id="hudSub">RTD Pt100 — main-engine cooling-water temperature</span></div>
  </div>
  <div class="overlay bl">
    <div class="readout"><i class="lamp-dot on" id="sysLamp"></i><span class="v" id="lampTxt">LOOP HEALTHY &middot; ADC 10-BIT</span></div>
  </div>
  <div class="hint-badge">drag &middot; orbit &nbsp;|&nbsp; pinch/scroll &middot; zoom</div>
</section>

<aside id="panel">
  <div class="panel-head">
    <h2>Signal Conditioning Rack</h2>
    <p>Sensor Interface — Marine Engine Monitoring &middot; Arduino 10-bit ADC</p>
  </div>

  <div class="tabs">
    <button class="tab active" data-pane="rtd">RTD Temp</button>
    <button class="tab" data-pane="press">4&ndash;20 mA</button>
    <button class="tab" data-pane="vib">Vibration</button>
  </div>

  <!-- ============ RTD ============ -->
  <div class="pane active" id="pane-rtd">
    <div class="section">
      <h2>Readouts — Pt100</h2>
      <div class="readouts">
        <div class="ro"><div class="lbl">Raw ADC</div><div class="val amber" id="rAdc">102</div></div>
        <div class="ro"><div class="lbl">Sensor V</div><div class="val cyan" id="rVolt">0.50<span class="unit"> V</span></div></div>
        <div class="ro"><div class="lbl">Raw temp</div><div class="val cyan" id="rRawT">0.0<span class="unit"> &deg;C</span></div></div>
        <div class="ro"><div class="lbl">Filtered temp</div><div class="val" id="rFilT">0.0<span class="unit"> &deg;C</span></div></div>
        <div class="ro"><div class="lbl">RTD resistance</div><div class="val amber" id="rRes">100.0<span class="unit"> &Omega;</span></div></div>
        <div class="ro"><div class="lbl">Noise p-p</div><div class="val" id="rNoise">0.0<span class="unit"> &deg;C</span></div></div>
      </div>
    </div>
    <div class="section">
      <h2>Coolant Temperature Input</h2>
      <div class="ctl">
        <div class="row"><label>True water temperature</label><output id="oTemp">25 &deg;C</output></div>
        <input type="range" id="sTemp" min="0" max="100" step="1" value="25">
      </div>
      <div class="preset-row">
        <button class="preset" data-t="0">0&deg;</button>
        <button class="preset" data-t="25">25&deg;</button>
        <button class="preset" data-t="50">50&deg;</button>
        <button class="preset" data-t="75">75&deg;</button>
        <button class="preset" data-t="100">100&deg;</button>
        <button class="preset primary" id="bStep">&#9889; Step 50&rarr;75 &deg;C</button>
      </div>
      <div class="note">Sensor time constant &tau; = <b>15 s</b> — the probe responds slowly. Watch 63.2&nbsp;% rise on the trace (Task 3).</div>
    </div>
    <div class="section">
      <h2>Conditioning — Filter &amp; Noise (Task 2)</h2>
      <div class="preset-row" id="segFilt">
        <button class="preset" data-f="1">RAW</button>
        <button class="preset" data-f="5">MA-5</button>
        <button class="preset active" data-f="10">MA-10</button>
        <button class="preset" data-f="20">MA-20</button>
      </div>
      <div class="preset-row">
        <button class="preset" id="bNoise">Inject 50 Hz mains noise</button>
      </div>
      <div class="note">Expected: raw &asymp; <b>1&ndash;2 &deg;C</b> noise &middot; MA-10 &asymp; <b>0.2 &deg;C</b> &middot; MA-20 &asymp; <b>0.1 &deg;C</b> (but slower response).</div>
    </div>
    <div class="section">
      <h2>Calibration Log (Task 1)</h2>
      <div class="preset-row">
        <button class="preset" id="bCal">&#65291; Record point</button>
        <button class="preset danger" id="bCalClr">Clear</button>
      </div>
      <div class="table-host" style="height:160px">
        <table class="data-table">
          <thead><tr><th>True &deg;C</th><th>ADC</th><th>Calc &deg;C</th><th>Err</th></tr></thead>
          <tbody id="calBody"></tbody>
        </table>
      </div>
      <div class="note" id="calFit">Fit: record &ge; 2 points &rarr; T = a&middot;V + b</div>
    </div>
    <div class="section">
      <h2>Temperature Trace</h2>
      <canvas class="scope" id="scopeRtd"></canvas>
      <div class="legend"><b class="lgSp">&mdash; true</b><b class="lgRaw">&mdash; raw sensor</b><b class="lgFil">&mdash; filtered</b></div>
    </div>
  </div>

  <!-- ============ PRESSURE ============ -->
  <div class="pane" id="pane-press">
    <div class="section">
      <h2>Readouts — Ballast Discharge</h2>
      <div class="readouts">
        <div class="ro"><div class="lbl">Loop current</div><div class="val amber" id="pmA">8.00<span class="unit"> mA</span></div></div>
        <div class="ro"><div class="lbl">Burden V (250 &Omega;)</div><div class="val cyan" id="pV">2.00<span class="unit"> V</span></div></div>
        <div class="ro"><div class="lbl">Raw ADC</div><div class="val cyan" id="pAdc">409</div></div>
        <div class="ro"><div class="lbl">Pressure</div><div class="val" id="pBar">2.50<span class="unit"> bar</span></div></div>
      </div>
      <div class="alarmbar" id="pAlarm">LOOP OK — 4–20 mA HEALTHY</div>
    </div>
    <div class="section">
      <h2>Pump Discharge Pressure</h2>
      <div class="ctl">
        <div class="row"><label>Commanded pressure</label><output id="oPr">2.5 bar</output></div>
        <input type="range" id="sPr" min="0" max="10" step="0.1" value="2.5">
      </div>
      <div class="preset-row">
        <button class="preset" id="bHyst">&#9654; Hysteresis sweep 0&rarr;10&rarr;0</button>
        <button class="preset primary" id="bPStep">&#9889; Step 5&rarr;7 bar</button>
      </div>
      <div class="note">Task 1: hysteresis H = |P&uarr; &minus; P&darr;| &asymp; <b>&plusmn;0.1 bar</b> (1&nbsp;% FS). Task 2: first-order settle <b>50&ndash;100 ms</b>.</div>
    </div>
    <div class="section">
      <h2>Fault Injection (Task 3)</h2>
      <div class="preset-row">
        <button class="preset danger" id="bOpen">Open circuit &lt; 3.5 mA</button>
        <button class="preset danger" id="bShort">Short circuit &gt; 21 mA</button>
        <button class="preset on" id="bClear">&#10003; Clear fault</button>
      </div>
      <div class="note">Diagnostics: current &lt; <b>3.5 mA</b> &rarr; OPEN alarm &middot; &gt; <b>21 mA</b> &rarr; SHORT alarm &middot; recovery is automatic when fault removed.</div>
    </div>
    <div class="section">
      <h2>Pressure Trace</h2>
      <canvas class="scope" id="scopePr"></canvas>
      <div class="legend"><b class="lgSp">&mdash; commanded</b><b class="lgFil">&mdash; measured</b></div>
    </div>
  </div>

  <!-- ============ VIBRATION ============ -->
  <div class="pane" id="pane-vib">
    <div class="section">
      <h2>Readouts — Main Bearing</h2>
      <div class="readouts">
        <div class="ro"><div class="lbl">Accel (inst)</div><div class="val cyan" id="vG">0.00<span class="unit"> g</span></div></div>
        <div class="ro"><div class="lbl">RMS (100 smp)</div><div class="val" id="vRms">0.00<span class="unit"> g</span></div></div>
        <div class="ro"><div class="lbl">Peak |g|</div><div class="val amber" id="vPk">0.00<span class="unit"> g</span></div></div>
        <div class="ro"><div class="lbl">Sensor out</div><div class="val cyan" id="vV">2.500<span class="unit"> V</span></div></div>
        <div class="ro"><div class="lbl">Offset &epsilon;</div><div class="val amber" id="vOff">&mdash; <span class="unit">V</span></div></div>
        <div class="ro"><div class="lbl">Inject freq</div><div class="val" id="vF">0<span class="unit"> Hz</span></div></div>
      </div>
      <div class="alarmbar" id="vAlarm">BEARING NORMAL — RMS &lt; 2 g</div>
    </div>
    <div class="section">
      <h2>Bearing Condition (Task 3)</h2>
      <div class="preset-row" id="segCond">
        <button class="preset active" data-c="0">Normal</button>
        <button class="preset" data-c="1">Early spall</button>
        <button class="preset" data-c="2">Advanced</button>
      </div>
      <div class="ctl">
        <div class="row"><label>Sine injection (Task 2) — 2 g</label><output id="oVf">off</output></div>
        <input type="range" id="sVf" min="0" max="1000" step="10" value="0">
      </div>
      <div class="preset-row">
        <button class="preset primary" id="bZeroCal">&#8960; Static-offset cal (Task 1)</button>
        <button class="preset" id="bPkReset">Reset peak</button>
      </div>
      <div class="note">Sensor: &plusmn;10 g, <b>100 mV/g</b>, 2.5 V @ 0 g. Thresholds: RMS &gt; <b>5 g</b> &rarr; warning &middot; |peak| &gt; <b>8 g</b> &rarr; SPALL ALARM. Anti-alias filter 1 kHz rolls off high-freq injection.</div>
    </div>
    <div class="section">
      <h2>Accelerometer Waveform</h2>
      <canvas class="scope" id="scopeVib"></canvas>
      <div class="legend"><b class="lgFil">&mdash; acceleration (&plusmn;10 g)</b><b class="lgSp">&mdash; &plusmn;8 g alarm</b></div>
    </div>
  </div>
</aside>

<footer>
  <span>Sensor Interface &amp; Signal Conditioning &middot; rendered in WebGL</span>
  <span>Orbit: drag &middot; Zoom: wheel</span>
</footer>

<script src="js/script.js"></script>
<script>
window.addEventListener('load',()=>{
  const t=document.querySelector('.tab[data-pane="${tab}"]');
  if(t) t.click();
});
</script>
</body>
</html>
`;
}

function buildModule({ dir, tab, title }) {
  const modDir = path.join(baseDir, dir);
  fs.mkdirSync(path.join(modDir, 'css'), { recursive: true });
  fs.mkdirSync(path.join(modDir, 'js'), { recursive: true });
  fs.writeFileSync(path.join(modDir, 'index.html'), pageHtml(title, tab));
  fs.writeFileSync(path.join(modDir, 'css', 'style.css'), themeCss);
  fs.writeFileSync(path.join(modDir, 'js', 'script.js'), engineJs);
  console.log(`Built ${dir}/`);
}

modules.forEach(buildModule);

// backup original combined page
if (fs.existsSync(path.join(baseDir, 'index.html')) && !fs.existsSync(path.join(baseDir, 'index_original.html'))) {
  fs.copyFileSync(path.join(baseDir, 'index.html'), path.join(baseDir, 'index_original.html'));
}

// ---- landing page ----
const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Marine Sensor Interface & Signal Conditioning</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
  <style>
    body {
      margin: 0;
      padding: 40px;
      font-family: 'Inter', sans-serif;
      color: #fff;
      background: #051a2a;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    .experiment-cards {
      display: flex;
      gap: 20px;
      flex-wrap: wrap;
      justify-content: center;
      max-width: 1000px;
    }
    .card {
      flex: 1;
      min-width: 250px;
      background: #155a8a;
      border: 2px solid #2eaed6;
      padding: 24px;
      border-radius: 12px;
      color: #fff;
      text-decoration: none;
      transition: all 0.2s;
      box-shadow: 0 8px 16px rgba(0,0,0,0.4);
    }
    .card:hover {
      transform: translateY(-5px);
      background: #1e70a8;
      box-shadow: 0 12px 24px rgba(46,174,214,0.3);
    }
    .card h3 {
      margin-top: 0;
      color: #87ceeb;
    }
  </style>
</head>
<body>
  <h1 style="font-size: 36px; margin-bottom: 20px; text-align: center;">Sensor Interface &amp; Signal Conditioning</h1>
  <p style="font-size: 18px; margin-bottom: 40px; max-width: 700px; line-height: 1.6; text-align: center; color: #aaddff;">
    Welcome to the pedagogical simulation. To reduce cognitive overload and focus learning objectives, the system has been split into three distinct modules. Please select an experiment below to begin.
  </p>
  <div class="experiment-cards">
    <a href="RTD_Temperature_Signal_Conditioning/index.html" class="card">
      <h3>Experiment 1</h3>
      <p style="font-weight: 600; margin-bottom: 8px;">RTD Temperature Signal Conditioning</p>
      <p style="font-size: 13px; color: #aaddff;">Pt100 probe on main-engine cooling water — ADC calibration, moving-average filtering, and first-order thermal lag.</p>
    </a>
    <a href="Current_Loop_Pressure_Monitoring/index.html" class="card">
      <h3>Experiment 2</h3>
      <p style="font-weight: 600; margin-bottom: 8px;">4–20 mA Current-Loop Pressure Monitoring</p>
      <p style="font-size: 13px; color: #aaddff;">Ballast pump discharge pressure transducer — hysteresis, first-order settling, and open/short loop fault diagnostics.</p>
    </a>
    <a href="Vibration_Bearing_Monitoring/index.html" class="card">
      <h3>Experiment 3</h3>
      <p style="font-weight: 600; margin-bottom: 8px;">Vibration Bearing Monitoring</p>
      <p style="font-size: 13px; color: #aaddff;">±10 g accelerometer on the main bearing — static-offset calibration, sine injection, and spall-fault alarm thresholds.</p>
    </a>
  </div>
</body>
</html>`;

fs.writeFileSync(path.join(baseDir, 'index.html'), indexHtml);

console.log('Successfully built experiment4 modules with the paper/blueprint template and the landing page.');
