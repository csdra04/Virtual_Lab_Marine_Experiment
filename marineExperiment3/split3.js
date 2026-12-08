const fs = require('fs');

const html = fs.readFileSync('exp3.html', 'utf8');

function makeExperiment(tabNum, title) {
    let newHtml = html;
    
    // Replace title
    newHtml = newHtml.replace(
        '<title>Actuator Control Lab — Embedded Cyber-Physical Systems</title>', 
        `<title>${title} — Marine Actuator Control Systems</title>`
    );
    
    let css = '';
    let injectScript = '';

    if (tabNum === 1) {
        // Servo Motor Control Analysis
        // Hide main tabs
        css += `#panel > .tabs:first-child { display: none !important; }\n`;
        // Hide stepper content just in case
        css += `#content-tab-2 { display: none !important; }\n`;
        
        // Hide Servo Fault Injection block
        css += `#srv-content-tab-3 > div:last-child { display: none !important; }\n`;
        
        injectScript = `
<script>
  window.addEventListener('load', () => {
    setTimeout(() => {
      const t1 = document.getElementById('tab-1');
      if(t1) t1.click();
    }, 150);
  });
</script>
`;
    } else if (tabNum === 2) {
        // Stepper Motor Control
        css += `#panel > .tabs:first-child { display: none !important; }\n`;
        
        // Hide Stepper Fault Injection
        css += `#content-tab-2 > div.section:last-child { display: none !important; }\n`;

        injectScript = `
<script>
  window.addEventListener('load', () => {
    setTimeout(() => {
      const t2 = document.getElementById('tab-2');
      if(t2) t2.click();
    }, 150);
  });
</script>
`;
    } else if (tabNum === 3) {
        // Fault Injection
        // Keep everything visible, let user switch between them.
    }

    if (css) {
        newHtml = newHtml.replace('</head>', `  <style>\n${css}  </style>\n</head>`);
    }
    if (injectScript) {
        newHtml = newHtml.replace('</body>', `${injectScript}</body>`);
    }
    
    fs.writeFileSync(`experiment${tabNum}.html`, newHtml);
}

makeExperiment(1, "Exp 1: Servo Motor Control Analysis");
makeExperiment(2, "Exp 2: Stepper Motor Envelope & Profiling");
makeExperiment(3, "Exp 3: Actuator Fault Injection");

// Backup original
fs.copyFileSync('exp3.html', 'exp3_original.html');
// Remove original so index.html acts as the new entry
fs.unlinkSync('exp3.html');

// Create the landing page index.html
const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Marine Actuator Control Systems</title>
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
  <h1 style="font-size: 36px; margin-bottom: 20px; text-align: center;">Marine Actuator Control Systems</h1>
  <p style="font-size: 18px; margin-bottom: 40px; max-width: 700px; line-height: 1.6; text-align: center; color: #aaddff;">
    Welcome to the pedagogical simulation. To reduce cognitive overload and focus learning objectives, the system has been split into three distinct modules. Please select an experiment below to begin.
  </p>
  <div class="experiment-cards">
    <a href="experiment1.html" class="card">
      <h3>Experiment 1</h3>
      <p style="font-weight: 600; margin-bottom: 8px;">Servo Motor Control Analysis</p>
      <p style="font-size: 13px; color: #aaddff;">Focuses on closed-loop feedback, static/dynamic accuracy, and load effects for the Steering Gear.</p>
    </a>
    <a href="experiment2.html" class="card">
      <h3>Experiment 2</h3>
      <p style="font-weight: 600; margin-bottom: 8px;">Stepper Motor Envelope & Profiling</p>
      <p style="font-size: 13px; color: #aaddff;">Focuses on open-loop microstepping, torque-speed trade-offs, and acceleration ramping for the Anchor Windlass.</p>
    </a>
    <a href="experiment3.html" class="card">
      <h3>Experiment 3</h3>
      <p style="font-weight: 600; margin-bottom: 8px;">Actuator Fault Injection</p>
      <p style="font-size: 13px; color: #aaddff;">Focuses on diagnosing mechanical stiction, EMI noise, and magnetic slippage across both actuator types.</p>
    </a>
  </div>
</body>
</html>`;

fs.writeFileSync('index.html', indexHtml);

console.log("Successfully split marineExperiment3 into 3 experiment files and created the landing page index.html.");
