import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
} from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'
import type { RevenueTrendPoint } from '@/api/types'
import { formatCompact, formatCurrency, formatDate, formatNumber } from '@/utils/format'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Filler, Tooltip)

/** Chart tokens (dataviz reference palette, light surface). One series per chart → slot 1. */
const SERIES_1 = '#2a78d6'
const SERIES_1_WASH = 'rgba(42, 120, 214, 0.10)'
const GRID = '#e1e0d9'
const MUTED = '#898781'
const INK_SECONDARY = '#52514e'

ChartJS.defaults.font.family = "'Inter', system-ui, sans-serif"
ChartJS.defaults.font.size = 11
ChartJS.defaults.color = MUTED

const tooltip = {
  backgroundColor: '#ffffff',
  titleColor: '#0b0b0b',
  bodyColor: INK_SECONDARY,
  borderColor: 'rgba(11,11,11,0.10)',
  borderWidth: 1,
  padding: 10,
  boxPadding: 4,
  usePointStyle: true,
} as const

const axis = {
  grid: { color: GRID, drawTicks: false },
  border: { display: false },
  ticks: { padding: 6 },
} as const

export function RevenueTrendChart({ points, currency }: { points: RevenueTrendPoint[]; currency: string }) {
  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...tooltip,
        callbacks: {
          title: (items) => formatDate(points[items[0].dataIndex].date),
          label: (item) => `Revenue: ${formatCurrency(item.parsed.y ?? 0, currency)}`,
          afterLabel: (item) => `Bookings: ${formatNumber(points[item.dataIndex].bookings)}`,
        },
      },
    },
    scales: {
      x: { ...axis, grid: { display: false }, ticks: { ...axis.ticks, maxTicksLimit: 8, maxRotation: 0 } },
      y: { ...axis, beginAtZero: true, ticks: { ...axis.ticks, callback: (v) => formatCompact(Number(v)) } },
    },
  }
  return (
    <Line
      aria-label="Daily revenue trend"
      role="img"
      options={options}
      data={{
        labels: points.map((p) => new Date(p.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })),
        datasets: [
          {
            data: points.map((p) => p.revenue),
            borderColor: SERIES_1,
            backgroundColor: SERIES_1_WASH,
            borderWidth: 2,
            fill: true,
            tension: 0.3,
            pointRadius: points.length === 1 ? 5 : 0,
            pointHoverRadius: 5,
            pointBackgroundColor: SERIES_1,
            pointBorderColor: '#ffffff',
            pointBorderWidth: 2,
            pointHitRadius: 12,
          },
        ],
      }}
    />
  )
}

interface HBarProps {
  labels: string[]
  values: number[]
  /** Tooltip value formatter. */
  format: (v: number) => string
  max?: number
  ariaLabel: string
}

export function HorizontalBarChart({ labels, values, format, max, ariaLabel }: HBarProps) {
  const options: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { ...tooltip, displayColors: false, callbacks: { label: (item) => format(item.parsed.x ?? 0) } },
    },
    scales: {
      x: { ...axis, beginAtZero: true, max, ticks: { ...axis.ticks, callback: (v) => (max === 100 ? `${v}%` : formatCompact(Number(v))) } },
      y: { ...axis, grid: { display: false }, ticks: { ...axis.ticks, color: INK_SECONDARY } },
    },
  }
  return (
    <Bar
      aria-label={ariaLabel}
      role="img"
      options={options}
      data={{
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: SERIES_1,
            hoverBackgroundColor: '#256abf',
            borderRadius: { topRight: 4, bottomRight: 4 },
            borderSkipped: 'start',
            barPercentage: 0.7,
            categoryPercentage: 0.9,
          },
        ],
      }}
    />
  )
}
