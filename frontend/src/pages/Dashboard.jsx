import React, { useState, useEffect } from 'react'
import axios from 'axios'
import { Line, Bar, Doughnut } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import TopicChat from '../components/TopicChat'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

export default function Dashboard() {
  const [user, setUser] = useState(null)
  const [progress, setProgress] = useState(null)
  const [topics, setTopics] = useState([])
  const [loading, setLoading] = useState(true)
  const [chatTopic, setChatTopic] = useState(null)

  useEffect(() => {
    const storedUser = JSON.parse(localStorage.getItem('user') || 'null')
    if (storedUser) {
      setUser(storedUser)
      fetchData(storedUser.id)
    }
  }, [])

  const fetchData = async (userId) => {
    try {
      const [progressRes, topicsRes] = await Promise.all([
        axios.get(`/api/progress/${userId}`),
        axios.get(`/api/topics/${userId}`)
      ])
      setProgress(progressRes.data)
      setTopics(topicsRes.data.topics)
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
      </div>
    )
  }

  const weakCount = topics.filter(t => t.status === 'Weak').length
  const mediumCount = topics.filter(t => t.status === 'Medium').length
  const strongCount = topics.filter(t => t.status === 'Strong').length
  const unattemptedCount = topics.filter(t => t.status === 'Unattempted').length

  const topicLabels = topics.map(t => t.name.length > 15 ? t.name.substring(0, 15) + '...' : t.name)
  const topicAccuracies = topics.map(t => t.accuracy || 0)
  const topicStatuses = topics.map(t => {
    if (t.status === 'Weak') return 'weak'
    if (t.status === 'Medium') return 'medium'
    if (t.status === 'Strong') return 'strong'
    return 'unattempted'
  })

  const statusColors = topicStatuses.map(s => {
    if (s === 'weak') return '#ef4444'
    if (s === 'medium') return '#f59e0b'
    if (s === 'strong') return '#10b981'
    return '#9ca3af'
  })

  const progressData = progress?.attempts || []
  const recentAttempts = progressData.slice(-10)

  // Chart configs
  const accuracyChartData = {
    labels: topicLabels,
    datasets: [{
      label: 'Accuracy %',
      data: topicAccuracies,
      backgroundColor: statusColors,
      borderColor: statusColors.map(c => c + 'CC'),
      borderWidth: 2,
      borderRadius: 8,
      borderSkipped: false,
    }]
  }

  const progressChartData = {
    labels: recentAttempts.map(a => new Date(a.attempted_at).toLocaleDateString()),
    datasets: [{
      label: 'Score',
      data: recentAttempts.map(a => a.score * 100),
      borderColor: '#667eea',
      backgroundColor: 'rgba(102, 126, 234, 0.1)',
      fill: true,
      tension: 0.4,
      pointBackgroundColor: '#667eea',
      pointBorderColor: '#fff',
      pointBorderWidth: 2,
      pointRadius: 5,
    }]
  }

  const statusChartData = {
    labels: ['Weak', 'Medium', 'Strong', 'Unattempted'],
    datasets: [{
      data: [weakCount, mediumCount, strongCount, unattemptedCount],
      backgroundColor: ['#ef4444', '#f59e0b', '#10b981', '#9ca3af'],
      borderWidth: 0,
    }]
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.9)',
        padding: 12,
        titleFont: { size: 14 },
        bodyFont: { size: 13 },
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        grid: { color: 'rgba(0,0,0,0.05)' },
        ticks: { font: { size: 11 } }
      },
      x: {
        grid: { display: false },
        ticks: { font: { size: 11 }, maxRotation: 45, minRotation: 45 }
      }
    }
  }

  const progressChartOptions = {
    ...chartOptions,
    scales: {
      y: { ...chartOptions.scales.y, max: 100 },
      x: { ...chartOptions.scales.x, ticks: { ...chartOptions.scales.x.ticks, maxRotation: 0 } }
    }
  }

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: {
      legend: { position: 'bottom', labels: { padding: 16, font: { size: 12 } } },
      tooltip: chartOptions.plugins.tooltip
    }
  }

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Welcome back, {user?.name}!</h1>
          <p className="text-gray-500 mt-1">Here's your study progress overview</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setChatTopic(topics.find(t => t.status === 'Weak')?.name || topics[0]?.name)}
            className="btn btn-primary"
          >
            💬 Ask Tutor
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Weak Topics"
          value={weakCount}
          icon="🔴"
          color="weak"
          trend={`Needs attention`}
        />
        <StatCard
          title="Medium Topics"
          value={mediumCount}
          icon="🟡"
          color="medium"
          trend={`Partially understood`}
        />
        <StatCard
          title="Strong Topics"
          value={strongCount}
          icon="🟢"
          color="strong"
          trend={`Well mastered`}
        />
        <StatCard
          title="Total Attempts"
          value={progress?.attempts?.length || 0}
          icon="📝"
          color="primary"
          trend={`Quizzes taken`}
        />
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Topic Accuracy */}
        <div className="card p-6 animate-fade-in">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Topic Accuracy Overview</h3>
          <div className="h-72">
            <Bar data={accuracyChartData} options={chartOptions} />
          </div>
          <p className="text-sm text-gray-500 mt-3 text-center">
            Colors indicate mastery level: Red=Weak, Yellow=Medium, Green=Strong, Gray=Unattempted
          </p>
        </div>

        {/* Progress Over Time */}
        <div className="card p-6 animate-fade-in">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Progress Over Time</h3>
          <div className="h-72">
            {recentAttempts.length > 0 ? (
              <Line data={progressChartData} options={progressChartOptions} />
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400">
                <p>No quiz attempts yet. Take a diagnostic quiz to see progress!</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Topic Status Distribution */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-6 animate-fade-in">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Topic Status Distribution</h3>
          <div className="h-64 flex items-center justify-center">
            <Doughnut data={statusChartData} options={doughnutOptions} />
          </div>
        </div>

        {/* Quick Actions */}
        <div className="card p-6 animate-fade-in">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Quick Actions</h3>
          <div className="space-y-3">
            <ActionButton
              icon="📁"
              title="Upload Materials"
              desc="Add syllabus, notes, or past papers"
              onClick={() => window.location.href = '/upload'}
              color="primary"
            />
            <ActionButton
              icon="📝"
              title="Take Diagnostic Quiz"
              desc="Test your knowledge on a topic"
              onClick={() => window.location.href = '/quiz'}
              color="secondary"
            />
            <ActionButton
              icon="🔍"
              title="View Gap Report"
              desc="See detailed weak/medium/strong analysis"
              onClick={() => window.location.href = '/gap-report'}
              color="weak"
            />
            <ActionButton
              icon="📅"
              title="Generate Revision Plan"
              desc="Get a personalized study schedule"
              onClick={() => window.location.href = '/revision-plan'}
              color="strong"
            />
          </div>
        </div>
      </div>

      {/* Topic Chat Sidebar */}
      {chatTopic && (
        <TopicChat
          topicName={chatTopic}
          userId={user.id}
          onClose={() => setChatTopic(null)}
        />
      )}
    </div>
  )
}

function StatCard({ title, value, icon, color, trend }) {
  const colorClasses = {
    weak: 'bg-weak-100 text-weak-600',
    medium: 'bg-medium-100 text-medium-600',
    strong: 'bg-strong-100 text-strong-600',
    primary: 'bg-primary-100 text-primary-600',
    secondary: 'bg-secondary-100 text-secondary-600',
  }

  return (
    <div className="card p-5 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="text-3xl font-bold text-gray-800 mt-1">{value}</p>
          <p className="text-xs text-gray-400 mt-1">{trend}</p>
        </div>
        <div className={`p-3 rounded-xl ${colorClasses[color]}`}>
          <span className="text-2xl">{icon}</span>
        </div>
      </div>
    </div>
  )
}

function ActionButton({ icon, title, desc, onClick, color }) {
  const colorClasses = {
    primary: 'hover:bg-primary-50 border-primary-100',
    secondary: 'hover:bg-secondary-50 border-secondary-100',
    weak: 'hover:bg-weak-50 border-weak-100',
    medium: 'hover:bg-medium-50 border-medium-100',
    strong: 'hover:bg-strong-50 border-strong-100',
  }

  return (
    <button
      onClick={onClick}
      className={`w-full p-4 rounded-xl border transition-all text-left flex items-center gap-4 ${colorClasses[color]}`}
    >
      <span className="text-2xl">{icon}</span>
      <div className="flex-1">
        <p className="font-medium text-gray-800">{title}</p>
        <p className="text-sm text-gray-500">{desc}</p>
      </div>
      <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
    </button>
  )
}