import { useEffect, useRef } from 'react'
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)

export default function LoanTrendChart({ months }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const theme = getComputedStyle(canvas)
    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: months.map(({ month }) => month.slice(0, 7)),
        datasets: [{
          data: months.map(({ loan_count }) => loan_count ?? null),
          backgroundColor: theme.getPropertyValue('--blue').trim(),
          borderRadius: 4,
          maxBarThickness: 34,
          minBarLength: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        locale: 'ko-KR',
        animation: false,
        scales: {
          x: { grid: { display: false }, ticks: { maxRotation: 0 } },
          y: {
            beginAtZero: true,
            title: { display: true, text: '대출 건수' },
            ticks: { precision: 0 },
          },
        },
        plugins: {
          tooltip: {
            callbacks: {
              label: ({ formattedValue }) => `대출 ${formattedValue}건`,
              afterLabel: ({ dataIndex }) => `포함 도서 ${months[dataIndex].observed_book_count}권`,
            },
          },
        },
      },
    })

    return () => chart.destroy()
  }, [months])

  return (
    <div className="market-trend-chart">
      <canvas ref={canvasRef} role="img" aria-label="선택 도서 월별 대출 건수 막대그래프"
        aria-describedby="market-trend-note" />
    </div>
  )
}
