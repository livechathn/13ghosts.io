import {
  AmbientLight, BoxGeometry, Color, DirectionalLight, GridHelper, Group,
  Mesh, MeshStandardMaterial, OrthographicCamera, Scene, WebGLRenderer
} from "./vendor/three.module.min.js";

const stage = document.querySelector("#stage");
const chinese = document.documentElement.lang === "zh-Hans";
const cursor = document.querySelector("#cursor");
const cutoff = "2024-08-01";
const percent = new Intl.NumberFormat("es", { style: "percent", maximumFractionDigits: 2 });
const colors = {
  train: 0xff6674,
  test: 0xa48afa,
  window: 0x7df8d5,
  target: 0xfff8f6
};
const shown = 41;

async function loadReturns() {
  const response = await fetch(new URL("./btc-usdt-diario.csv", import.meta.url));
  if (!response.ok) throw new Error("No se pudo leer el CSV.");
  const prices = (await response.text()).trim().split(/\r?\n/).slice(1).map(line => {
    const [date, close] = line.split(",");
    return { date, close: Number(close) };
  });
  return prices.slice(1).map(({ date, close }, index) => ({
    date,
    value: Math.log(close / prices[index].close)
  }));
}

function makeChart() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.domElement.setAttribute("aria-hidden", "true");
  const scene = new Scene();
  const camera = new OrthographicCamera(-7, 7, 4, -4, .1, 100);
  const key = new DirectionalLight(0xffe5f4, 2);
  key.position.set(-3, 6, 5);
  const grid = new GridHelper(13, 24, 0x9975a8, 0x37263f);
  grid.scale.z = .34;
  const group = new Group();
  const geometry = new BoxGeometry(.21, 1, .62);
  const materials = Object.fromEntries(Object.entries(colors).map(([name, color]) => [
    name,
    new MeshStandardMaterial({
      color, roughness: .65, metalness: .15, emissive: new Color(color), emissiveIntensity: .24
    })
  ]));
  const bars = Array.from({ length: shown }, (_, index) => {
    const bar = new Mesh(geometry, materials.train);
    bar.position.x = (index - (shown - 1) / 2) * .285;
    group.add(bar);
    return bar;
  });
  scene.add(new AmbientLight(0xd8bcef, 1.7), key, grid, group);

  function draw() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    const aspect = width / height;
    const halfWidth = Math.max(6.7, 2.55 * aspect);
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfWidth / aspect;
    camera.bottom = -camera.top;
    camera.position.set(aspect < 1.9 ? 2.35 : 3.2, 3.4, 13);
    camera.lookAt(0, .18, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  }

  function update(returns, index) {
    const start = Math.max(0, Math.min(index - 20, returns.length - shown));
    bars.forEach((bar, offset) => {
      const sample = start + offset;
      const { value, date } = returns[sample];
      const height = value * 14;
      const kind = sample === index ? "target" :
        sample < index && sample >= index - 5 ? "window" :
          date < cutoff ? "train" : "test";
      bar.position.y = height / 2;
      bar.scale.set(1, Math.max(.014, Math.abs(height)), kind === "window" || kind === "target" ? 1.65 : 1);
      bar.material = materials[kind];
    });
    draw();
  }

  stage.append(renderer.domElement);
  const fallback = document.querySelector("#stage-fallback");
  fallback.hidden = true;
  new ResizeObserver(draw).observe(stage);
  renderer.domElement.addEventListener("webglcontextlost", () => {
    renderer.domElement.hidden = true;
    fallback.hidden = false;
  });
  return update;
}

async function start() {
  const returns = await loadReturns();
  let chart;
  try {
    chart = makeChart();
  } catch {
    // The same controls and the static plot remain available without WebGL.
  }
  cursor.max = returns.length - 1;
  cursor.value = returns.findIndex(({ date }) => date === cutoff);
  const dateLabel = document.querySelector("#date");
  const actual = document.querySelector("#actual");
  const split = document.querySelector("#split");
  const window = document.querySelector("#input-window");
  function update() {
    const index = Number(cursor.value);
    const sample = returns[index];
    dateLabel.value = sample.date;
    cursor.setAttribute("aria-valuetext", sample.date);
    actual.textContent = percent.format(sample.value);
    split.textContent = sample.date < cutoff
      ? (chinese ? "训练 · xùn liàn" : "Entrenamiento")
      : (chinese ? "测试 · cè shì" : "Prueba");
    const inputs = returns.slice(index - 5, index).map(({ value }) => percent.format(value));
    window.textContent = (chinese ? "五个收益率 · wǔ gè shōu yì lǜ · " : "Ventana de cinco retornos · ") + inputs.join(" / ");
    chart?.(returns, index);
  }
  cursor.addEventListener("input", update);
  cursor.disabled = false;
  update();
}

start().catch(() => {
  document.querySelector("#input-window").textContent = chinese
    ? "控件不可用。下方仍可下载 CSV 并查看图表。"
    : "Controles no disponibles. El CSV y la gráfica se pueden consultar abajo.";
});
