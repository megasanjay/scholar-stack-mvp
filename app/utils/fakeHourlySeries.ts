/**
 * Placeholder hourly chart data for the last 24 hours until a real
 * analytics tool is wired in. Deterministic per seed and hour so the
 * chart doesn't jump around on every render.
 */
export const fakeHourlySeries = (seed: number, max = 40) => {
  const hash = (n: number) => {
    let t = (n + 0x6d2b79f5) | 0;

    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const now = new Date();
  const xAxis: string[] = [];
  const yAxis: number[] = [];

  for (let i = 23; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 60 * 60 * 1000);
    const hour = date.getHours();

    // Hours since epoch keeps each bucket's value stable as time moves on
    const bucket = Math.floor(date.getTime() / (60 * 60 * 1000));

    xAxis.push(
      `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? "AM" : "PM"}`,
    );
    // Busier during the day (peak ~2 PM), quieter overnight, plus some jitter
    const daytime = (1 - Math.cos(((hour - 2) / 24) * 2 * Math.PI)) / 2;
    const jitter = 0.6 + 0.4 * hash(seed * 100003 + bucket);

    yAxis.push(Math.round(max * (0.15 + 0.85 * daytime) * jitter));
  }

  return { xAxis, yAxis };
};
