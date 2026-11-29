import React, { useState, useEffect } from 'react'
import axios from 'axios'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js'
import TopicChat from '../components/TopicChat'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
)

export default function GapReport() {
  const [user] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'))
  const [gapReport, setGapReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [chatTopic, setChatTopic] = useState(null)

  useEffect(() => {
    fetchGapReport()
  }, [])

  const fetchGapReport = async () => {
    if (!user) return
    try {
      const res = await axios.get(`/api/gap-report/${user.id}`)
      setGapReport(res.data)
    } catch (err) {
      console.error('Failed to fetch gap report:', err)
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

  if (!gapReport) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Unable to load gap report</p>
      </div>
    )
  }

  const { weak_topics, medium_topics, strong_topics, summary } = gapReport
  const allTopics = [
    ...weak_topics.map(t => ({ ...t, category: 'weak' })),
    ...medium_topics.map(t => ({ ...t, category: 'medium' })),
    ...strong_topics.map(t => ({ ...t, category: 'strong' }))
  ]

  // Chart data
  const chartData = {
    labels: allTopics.map(t => t.name.length > 20 ? t.name.substring(0, 20) + '...' : t.name),
    datasets: [{
      label: 'Accuracy %',
      data: allTopics.map(t => t.accuracy),
      backgroundColor: allTopics.map(t => {
        if (t.category === 'weak') return '#ef4444'
        if (t.category === 'medium') return '#f59e0b'
        return '#10b981'
      }),
      borderRadius: 8,
      borderSkipped: false,
    }]
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y',
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.9)',
        padding: 12,
        callbacks: {
          label: (context) => {
            const topic = allTopics[context.dataIndex]
            return [
              `Accuracy: ${topic.accuracy}%`,
              `Status: ${topic.status}`,
              `Exam Frequency: ${topic.exam_frequency}`,
              `Attempts: ${topic.quiz_attempts_count}`
            ]
          }
        }
      }
    },
    scales: {
      x: {
        beginAtZero: true,
        max: 100,
        grid: { color: 'rgba(0,0,0,0.05)' },
        ticks: { font: { size: 11 } }
      },
      y: {
        grid: { display: false },
        ticks: { font: { size: 11 } }
      }
    }
  }

  const getStatusIcon = (status) => {
    if (status === 'Weak') return '🔴'
    if (status === 'Medium') return '🟡'
    return '🟢'
  }

  const getStatusColor = (status) => {
    if (status === 'Weak') return 'weak'
    if (status === 'Medium') return 'medium'
    return 'strong'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Gap Report</h1>
          <p className="text-gray-500 mt-1">
            Your personalized diagnosis — topics categorized by mastery level with data-backed reasons.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={fetchGapReport}
            className="btn btn-secondary"
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          title="Weak Topics"
          value={summary.weak_count}
          icon="🔴"
          color="weak"
          desc="Need serious work"
        />
        <SummaryCard
          title="Medium Topics"
          value={summary.medium_count}
          icon="🟡"
          color="medium"
          desc="Partially understood"
        />
        <SummaryCard
          title="Strong Topics"
          value={summary.strong_count}
          icon="🟢"
          color="strong"
          desc="Well mastered"
        />
        <SummaryCard
          title="Total Topics"
          value={summary.total_topics}
          icon="📚"
          color="primary"
          desc="In your syllabus"
        />
      </div>

      {/* Visual Overview */}
      <div className="card p-6 animate-fade-in">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Topic Accuracy Visualization</h3>
        <div className="h-[400px] lg:h-[500px]">
          {allTopics.length > 0 ? (
            <Bar data={chartData} options={chartOptions} />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400">
              <p>No quiz data yet. Take diagnostic quizzes to see your gap report.</p>
            </div>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-3 text-center">
          Bars show accuracy percentage. Red = Weak (below 50%), Yellow = Medium (50-79%), Green = Strong (80% or above)
        </p>
      </div>

      {/* Detailed Topic Lists */}
      <div className="space-y-6">
        {weak_topics.length > 0 && (
          <TopicCategorySection
            title="Weak Topics — Need Serious Work"
            icon="🔴"
            color="weak"
            topics={weak_topics}
            onChatClick={setChatTopic}
            emptyMessage="No weak topics — great job!"
          />
        )}

        {medium_topics.length > 0 && (
          <TopicCategorySection
            title="Medium Topics — Partially Understood"
            icon="🟡"
            color="medium"
            topics={medium_topics}
            onChatClick={setChatTopic}
            emptyMessage="No medium topics"
          />
        )}

        {strong_topics.length > 0 && (
          <TopicCategorySection
            title="Strong Topics — Well Mastered"
            icon="🟢"
            color="strong"
            topics={strong_topics}
            onChatClick={setChatTopic}
            emptyMessage="No strong topics yet"
          />
        )}

        {allTopics.length === 0 && (
          <div className="card p-12 text-center animate-fade-in">
            <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="text-lg font-semibold text-gray-600 mb-2">No Gap Report Yet</h3>
            <p className="text-gray-500 mb-6">Take diagnostic quizzes on your topics to generate your personalized gap analysis.</p>
            <a href="/quiz" className="btn btn-primary inline-block">
              Take a Quiz
            </a>
          </div>
        )}
      </div>

      {/* Topic Chat */}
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

function SummaryCard({ title, value, icon, color, desc }) {
  const colorClasses = {
    weak: 'bg-weak-100 text-weak-600',
    medium: 'bg-medium-100 text-medium-600',
    strong: 'bg-strong-100 text-strong-600',
    primary: 'bg-primary-100 text-primary-600',
  }

  return (
    <div className="card p-5 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="text-3xl font-bold text-gray-800 mt-1">{value}</p>
          <p className="text-xs text-gray-400 mt-1">{desc}</p>
        </div>
        <div className={`p-3 rounded-xl ${colorClasses[color]}`}>
          <span className="text-2xl">{icon}</span>
        </div>
      </div>
    </div>
  )
}

function TopicCategorySection({ title, icon, color, topics, onChatClick, emptyMessage }) {
  const badgeColor = color === 'weak' ? 'weak' : color === 'medium' ? 'medium' : 'strong'

  return (
    <div className="card animate-fade-in">
      <div className="p-5 border-b border-gray-100 bg-gray-50">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{icon}</span>
          <h3 className="text-lg font-semibold text-gray-800">{title}</h3>
          <span className={`badge badge-${badgeColor} ml-auto`}>{topics.length} topic(s)</span>
        </div>
      </div>
      <div className="divide-y divide-gray-100">
        {topics.map((topic) => (
          <TopicCard key={topic.id} topic={topic} onChatClick={onChatClick} />
        ))}
      </div>
    </div>
  )
}

function TopicCard({ topic, onChatClick }) {
  const statusColor = topic.status === 'Weak' ? 'weak' : topic.status === 'Medium' ? 'medium' : 'strong'

  return (
    <div className="p-5 hover:bg-gray-50 transition-colors">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-xl ${statusColor === 'weak' ? 'bg-weak-100' : statusColor === 'medium' ? 'bg-medium-100' : 'bg-strong-100'}`}>
            <span className="text-2xl">
              {topic.status === 'Weak' ? '🔴' : topic.status === 'Medium' ? '🟡' : '🟢'}
            </span>
          </div>
          <div>
            <h4 className="font-semibold text-gray-800">{topic.name}</h4>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-sm">
              <span className={`badge badge-${statusColor}`}>
                {topic.status} ({topic.accuracy}%)
              </span>
              <span className="text-gray-500">Exam frequency: {topic.exam_frequency}</span>
              <span className="text-gray-500">Attempts: {topic.quiz_attempts_count}</span>
              <span className="text-gray-500">Correct: {topic.correct_answers}</span>
            </div>
            {topic.subtopics && topic.subtopics.length > 0 && (
              <p className="text-xs text-gray-400 mt-2">
                Subtopics: {topic.subtopics.slice(0, 5).join(', ')}
                {topic.subtopics.length > 5 && ` +${topic.subtopics.length - 5} more`}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 lg:ml-auto">
          <button
            onClick={() => onChatClick(topic.name)}
            className="btn btn-secondary text-sm px-4 py-2"
          >
            💬 Ask Tutor
          </button>
        </div>
      </div>
    </div>
  )
}