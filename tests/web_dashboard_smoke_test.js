const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appSrc = fs.readFileSync(path.join(__dirname, '..', 'web-dashboard', 'app.js'), 'utf8');
const match = appSrc.match(/export function computeComfortMetrics\(snap\)\s*\{[\s\S]*?\n\}/);
assert.ok(match, 'computeComfortMetrics function should exist in web-dashboard/app.js');

const computeComfortMetrics = new Function('snap', match[0].replace(/^export function computeComfortMetrics\(snap\)\s*\{/, '').replace(/\}$/, ''));

const normal = computeComfortMetrics({
  state: 'normal',
  dhtValid: true,
  mqValid: true,
  temperature: 25.5,
  humidity: 55,
  ratio: 1.0,
});
assert.ok(normal.overall >= 90, `Expected high comfort score for normal ideal room, got ${normal.overall}`);
assert.ok(normal.stability >= 90, `Expected high stability for normal room, got ${normal.stability}`);

const elevated = computeComfortMetrics({
  state: 'elevated',
  dhtValid: true,
  mqValid: true,
  temperature: 33,
  humidity: 78,
  ratio: 1.7,
});
assert.ok(elevated.gasScore < 45, `Expected low gasScore when elevated, got ${elevated.gasScore}`);
assert.ok(elevated.stability < 35, `Expected low stability when elevated, got ${elevated.stability}`);
assert.ok(elevated.overall < normal.overall, 'Elevated room comfort should be lower than normal room');

const error = computeComfortMetrics({
  state: 'sensor_error',
  dhtValid: false,
  mqValid: false,
  temperature: NaN,
  humidity: NaN,
  ratio: null,
});
assert.equal(error.gasScore, 0);
assert.equal(error.tempScore, 0);
assert.equal(error.humScore, 0);
assert.equal(error.stability, 0);

const sceneSrc = fs.readFileSync(path.join(__dirname, '..', 'web-dashboard', 'scene3d.js'), 'utf8');
assert.ok(!/new\s+THREE\.GridHelper/.test(sceneSrc), 'scene3d.js must not instantiate THREE.GridHelper');
assert.ok(/new\s+THREE\.Raycaster/.test(sceneSrc), 'scene3d.js should wire THREE.Raycaster for direct 3D object clicks');

const htmlSrc = fs.readFileSync(path.join(__dirname, '..', 'web-dashboard', 'index.html'), 'utf8');
assert.ok(htmlSrc.includes('data-theme="calm-light"'), 'index.html should default to calm-light neutral theme');
assert.ok(htmlSrc.includes('data-view="studio"') && htmlSrc.includes('data-view="analytics"') && htmlSrc.includes('data-view="control"'), 'index.html should expose the 3 production workspace views');
assert.ok(htmlSrc.includes('id="loginScreen"') && htmlSrc.includes('id="loginForm"'), 'index.html should provide clean production Admin Login page');
assert.ok(htmlSrc.includes('id="componentModal"') && htmlSrc.includes('id="closeCompFootBtn"'), 'index.html should provide 3D component detail dashboard modal with close back to 3D');
assert.ok(htmlSrc.includes('id="adminModal"') && htmlSrc.includes('id="logoutBtn"'), 'index.html should provide admin profile modal and logout control');
assert.ok(htmlSrc.includes('id="gasAreaChart"') && htmlSrc.includes('id="climateChart"') && htmlSrc.includes('id="gasBarChart"') && htmlSrc.includes('id="telemetryTableBody"'), 'index.html should include rich analytics visualizations and telemetry table');

const hashMatch = appSrc.match(/export function hashAdminSecret\(secret\)\s*\{[\s\S]*?\n\}/);
assert.ok(hashMatch, 'hashAdminSecret should exist in web-dashboard/app.js');
const hashAdminSecret = new Function('secret', hashMatch[0].replace(/^export function hashAdminSecret\(secret\)\s*\{/, '').replace(/\}$/, ''));
assert.equal(hashAdminSecret('udarakita7').length, 16, 'hashAdminSecret should produce 16-char hex digest');
assert.notEqual(hashAdminSecret('udarakita7'), hashAdminSecret('wrongpass'));

console.log('Web Dashboard 3D admin login, raycasting & calm-studio smoke test: OK');
