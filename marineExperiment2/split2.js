const fs = require('fs');

const html = fs.readFileSync('index.html', 'utf8');

function makeExperiment(tabNum, title) {
    const css = `
<style>
  .tabs { display: none !important; }
  #content-tab-1 { display: ${tabNum === 1 ? 'block' : 'none'} !important; }
  #content-tab-2 { display: ${tabNum === 2 ? 'block' : 'none'} !important; }
  #content-tab-3 { display: ${tabNum === 3 ? 'block' : 'none'} !important; }
  #content-tab-4 { display: ${tabNum === 4 ? 'block' : 'none'} !important; }
</style>
`;
    // Replace title
    let newHtml = html.replace(
        '<title>Modulating Process Flow — Marine Control Valve Dynamics</title>', 
        `<title>${title} — Marine Control Valve Dynamics</title>`
    );
    // Inject CSS
    newHtml = newHtml.replace('<aside id="panel">', '<aside id="panel">\n' + css);
    
    // Write out
    fs.writeFileSync(`experiment${tabNum}.html`, newHtml);
}

makeExperiment(1, "Exp 1: Equal % Characterization");
makeExperiment(2, "Exp 2: Linear Valve Characterization");
makeExperiment(3, "Exp 3: Pressure Drop Variation Study");
makeExperiment(4, "Exp 4: Fault Scenarios");

// Backup index.html just in case
fs.copyFileSync('index.html', 'index_backup.html');

// Now create the new index.html
const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Marine Control Valve Dynamics Experiments</title>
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
      min-width: 200px;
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
  <h1 style="font-size: 36px; margin-bottom: 20px; text-align: center;">Marine Control Valve Dynamics</h1>
  <p style="font-size: 18px; margin-bottom: 40px; max-width: 700px; line-height: 1.6; text-align: center; color: #aaddff;">
    Welcome to the pedagogical simulation. To reduce cognitive overload and focus learning objectives, the system has been split into four distinct modules. Please select an experiment below to begin.
  </p>
  <div class="experiment-cards">
    <a href="experiment1.html" class="card">
      <h3>Experiment 1</h3>
      <p style="font-weight: 600; margin-bottom: 8px;">Equal % Characterization</p>
      <p style="font-size: 13px; color: #aaddff;">Focuses on steady-state measurements and dynamic response testing for Equal % valves.</p>
    </a>
    <a href="experiment2.html" class="card">
      <h3>Experiment 2</h3>
      <p style="font-weight: 600; margin-bottom: 8px;">Linear Valve Characterization</p>
      <p style="font-size: 13px; color: #aaddff;">Focuses on characterization and response testing for Linear valves.</p>
    </a>
    <a href="experiment3.html" class="card">
      <h3>Experiment 3</h3>
      <p style="font-weight: 600; margin-bottom: 8px;">Flow Characteristics</p>
      <p style="font-size: 13px; color: #aaddff;">Focuses on pressure drop variation and comparing installed vs inherent characteristics.</p>
    </a>
    <a href="experiment4.html" class="card">
      <h3>Experiment 4</h3>
      <p style="font-weight: 600; margin-bottom: 8px;">Fault Scenarios</p>
      <p style="font-size: 13px; color: #aaddff;">Focuses on injecting physical wear and mechanical faults to observe control degradation.</p>
    </a>
  </div>
</body>
</html>`;

fs.writeFileSync('index.html', indexHtml);

console.log("Successfully split marineExperiment2 into 4 experiment files and created the landing page.");
