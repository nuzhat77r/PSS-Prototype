import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
} from 'chart.js'
import { Bar, Doughnut, Line } from 'react-chartjs-2'

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Filler, Tooltip, Legend)

const MONO = { family: 'JetBrains Mono', size: 10 }
const TICK = '#94a3b8'
const animation = { duration: 1000, easing: 'easeOutQuart' } as const

/** Load factor by route: Economy (navy) and Business (amber) bars. */
export function LoadFactorChart({ routes, economy, business }: { routes: string[]; economy: number[]; business: number[] }) {
  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.raw}%` } } },
    scales: {
      x: { grid: { display: false }, ticks: { font: MONO, color: TICK } },
      y: { min: 0, max: 100, grid: { color: 'rgba(0,0,0,0.04)' }, ticks: { font: MONO, color: TICK, callback: (v) => `${v}%` } },
    },
  }
  return (
    <Bar
      options={options}
      data={{
        labels: routes,
        datasets: [
          { label: 'Economy', data: economy, backgroundColor: '#0c4a6e', borderRadius: 5, barPercentage: 0.5 },
          { label: 'Business', data: business, backgroundColor: '#f59e0b', borderRadius: 5, barPercentage: 0.5 },
        ],
      }}
    />
  )
}

/** Fleet-wide booking status donut (Ticketed / Not Ticketed / Available). */
export function BookingDonut({ ticketed, notTicketed, available }: { ticketed: number; notTicketed: number; available: number }) {
  const total = ticketed + notTicketed + available || 1
  const pctOf = (n: number) => Math.round((n / total) * 100)
  const options: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    animation,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw}%` } } },
  }
  return (
    <Doughnut
      options={options}
      data={{
        labels: ['Ticketed', 'Not Ticketed', 'Available'],
        datasets: [{ data: [pctOf(ticketed), pctOf(notTicketed), pctOf(available)], backgroundColor: ['#0c4a6e', '#f59e0b', '#e2e8f0'], borderWidth: 0, hoverOffset: 6 }],
      }}
    />
  )
}

/** Revenue (area) and bookings (dashed) over the Data Filter range. */
export function RevenueBookingChart({ labels, revenue, bookings, revenueLabel }: { labels: string[]; revenue: number[]; bookings: number[]; revenueLabel: string }) {
  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation,
    plugins: { legend: { position: 'top', labels: { font: { size: 11 }, padding: 12 } }, tooltip: { mode: 'index', intersect: false } },
    scales: {
      x: { grid: { display: false }, ticks: { font: MONO, color: TICK, maxRotation: 0, autoSkip: true } },
      y: { grid: { color: 'rgba(0,0,0,0.04)' }, ticks: { font: MONO, color: TICK, callback: (v) => new Intl.NumberFormat('en-US', { notation: 'compact' }).format(Number(v)) } },
      y1: { position: 'right', grid: { drawOnChartArea: false }, ticks: { font: MONO, color: '#f59e0b' }, beginAtZero: true },
    },
  }
  return (
    <Line
      options={options}
      data={{
        labels,
        datasets: [
          { label: revenueLabel, data: revenue, borderColor: '#0c4a6e', backgroundColor: 'rgba(12,74,110,0.07)', borderWidth: 2.5, pointRadius: 4, pointBackgroundColor: '#0c4a6e', tension: 0.4, fill: true },
          { label: 'Bookings', data: bookings, borderColor: '#f59e0b', backgroundColor: 'transparent', borderWidth: 2, pointRadius: 3, pointBackgroundColor: '#f59e0b', borderDash: [5, 3], tension: 0.4, yAxisID: 'y1' },
        ],
      }}
    />
  )
}
