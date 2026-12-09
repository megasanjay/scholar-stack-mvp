import type { MaybeRefOrGetter } from "vue";

// Chart colors per mode. Bar color is the brand pink, picked per mode so it
// clears 3:1 contrast on the card surface (pink-500 on white, pink-400 on zinc-900).
const palette = {
  dark: {
    axis: "#3f3f46",
    bar: "#fb64b6",
    grid: "#27272a",
    text: "#a1a1aa",
  },
  light: {
    axis: "#d4d4d8",
    bar: "#f6339a",
    grid: "#e4e4e7",
    text: "#71717a",
  },
};

/**
 * Shared ApexCharts setup for the 24-hour bar charts on the impact tab.
 * Only every 6th hour is labelled on the axis; the tooltip shows the full hour.
 */
export const useHourlyBarChart = (
  data: MaybeRefOrGetter<{ xAxis: string[]; yAxis: number[] }>,
  seriesName: string,
) => {
  const colorMode = useColorMode();

  const series = computed(() => [
    { name: seriesName, data: toValue(data).yAxis },
  ]);

  const options = computed(() => {
    const { xAxis } = toValue(data);
    const mode = colorMode.value === "dark" ? "dark" : "light";
    const colors = palette[mode];

    return {
      chart: {
        animations: { enabled: false },
        background: "transparent",
        fontFamily: "Inter, sans-serif",
        foreColor: colors.text,
        parentHeightOffset: 0,
        toolbar: { show: false },
        zoom: { enabled: false },
      },
      colors: [colors.bar],
      dataLabels: { enabled: false },
      grid: {
        borderColor: colors.grid,
        padding: { left: 4, right: 4 },
        strokeDashArray: 0,
        xaxis: { lines: { show: false } },
        yaxis: { lines: { show: true } },
      },
      legend: { show: false },
      plotOptions: {
        bar: {
          borderRadius: 4,
          borderRadiusApplication: "end",
          columnWidth: "65%",
        },
      },
      states: {
        active: { filter: { type: "none" } },
        hover: { filter: { type: "darken" } },
      },
      theme: { mode },
      tooltip: {
        theme: mode,
        x: {
          formatter: (_value: string, opts: { dataPointIndex: number }) =>
            xAxis[opts.dataPointIndex] ?? "",
        },
        y: {
          formatter: (value: number) => value.toLocaleString(),
        },
      },
      xaxis: {
        axisBorder: { color: colors.axis, show: true },
        axisTicks: { show: false },
        // Blank every label except each 6th hour so they don't crowd
        categories: xAxis.map((label, i) =>
          (xAxis.length - 1 - i) % 6 === 0 ? label : "",
        ),
        crosshairs: { show: false },
        labels: {
          rotate: 0,
          style: { fontSize: "12px" },
        },
        tooltip: { enabled: false },
      },
      yaxis: {
        forceNiceScale: true,
        labels: {
          formatter: (value: number) => Math.round(value).toLocaleString(),
          style: { fontSize: "12px" },
        },
        min: 0,
        tickAmount: 4,
      },
    };
  });

  return { options, series };
};
