const Charts = (() => {
  const instances = new Map();

  function palette() {
    const css = getComputedStyle(document.documentElement);
    const v = (name) => css.getPropertyValue(name).trim();
    return { a: v("--chart-a"), b: v("--chart-b"), neg: v("--chart-neg"), grid: v("--chart-grid"), text: v("--chart-text") };
  }

  function draw(canvas, config) {
    if (instances.has(canvas)) instances.get(canvas).destroy();
    const c = palette();
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.font.size = 12;
    Chart.defaults.color = c.text;
    Chart.defaults.borderColor = c.grid;
    const chart = new Chart(canvas, {
      ...config,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: document.documentElement.classList.contains("still") ? false : { duration: 350 },
        ...config.options,
        plugins: {
          legend: { display: false },
          tooltip: { padding: 10, cornerRadius: 4, displayColors: false },
          ...(config.options?.plugins || {}),
        },
      },
    });
    instances.set(canvas, chart);
    return chart;
  }

  const axis = (title, extra = {}) => ({
    title: { display: Boolean(title), text: title },
    grid: { drawTicks: false },
    border: { display: false },
    ticks: { padding: 6 },
    ...extra,
  });

  function line(canvas, labels, series, { xLabel, marker, yMoney } = {}) {
    const c = palette();
    return draw(canvas, {
      type: "line",
      data: {
        labels,
        datasets: series.map((s) => ({
          label: s.label,
          data: s.values,
          borderColor: c[s.color] || s.color,
          backgroundColor: (ctx) => {
            const base = c[s.color] || s.color;
            const area = ctx.chart.chartArea;
            if (!area || !/^#[0-9a-f]{6}$/i.test(base)) return base;
            const g = ctx.chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
            g.addColorStop(0, base + "40");
            g.addColorStop(1, base + "00");
            return g;
          },
          pointBackgroundColor: c[s.color] || s.color,
          fill: "origin",
          borderWidth: 2.5,
          tension: 0.25,
          pointRadius: labels.map((l) => (l === marker ? 5 : 2.5)),
        })),
      },
      options: {
        interaction: { mode: "index", intersect: false },
        scales: {
          x: axis(xLabel, { grid: { display: false } }),
          y: axis("", { ticks: { padding: 6, callback: (v) => (yMoney ? `${Math.round(v / 1000)}k` : v) } }),
        },
        plugins: {
          tooltip: {
            padding: 10, cornerRadius: 4, displayColors: false,
            callbacks: { label: (ctx) => `${ctx.dataset.label} ${yMoney ? `NT$${Math.round(ctx.parsed.y).toLocaleString("en-US")}` : Math.round(ctx.parsed.y * 10) / 10}` },
          },
        },
      },
    });
  }

  return { line };
})();
