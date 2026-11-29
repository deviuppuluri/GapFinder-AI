import React, { useState, useEffect } from 'react'
import axios from 'axios'

export default function RevisionPlan() {
  const [user] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'))
  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [message, setMessage] = useState(null)
  const [formData, setFormData] = useState({
    days_available: 7,
    hours_per_day: 2
  })
  const [expandedDay, setExpandedDay] = useState(null)

  useEffect(() => {
    fetchLatestPlan()
  }, [])

  const fetchLatestPlan = async () => {
    if (!user) return
    try {
      const res = await axios.get(`/api/revision-plan/${user.id}`)
      if (res.data.plan) {
        setPlan(res.data.plan)
      }
    } catch (err) {
      console.error('Failed to fetch plan:', err)
    }
  }

  const handleGeneratePlan = async () => {
    if (!user) return

    setGenerating(true)
    setMessage(null)

    try {
      const formDataObj = new FormData()
      formDataObj.append('user_id', user.id)
      formDataObj.append('days_available', formData.days_available)
      formDataObj.append('hours_per_day', formData.hours_per_day)

      const res = await axios.post('/api/revision-plan', formDataObj, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      if (res.data.success) {
        setPlan(res.data.plan)
        setMessage({ type: 'success', text: 'Revision plan generated successfully!' })
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.detail || 'Failed to generate plan.' })
    } finally {
      setGenerating(false)
    }
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  if (!plan) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Revision Plan</h1>
          <p className="text-gray-500 mt-1">
            Generate a personalized study schedule based on your weak topics and available time.
          </p>
        </div>

        {message && (
          <div className={`p-4 rounded-lg ${message.type === 'success' ? 'bg-strong-100 text-strong-700' : 'bg-weak-100 text-weak-700'}`}>
            {message.text}
          </div>
        )}

        {/* Plan Generator */}
        <div className="card p-6 animate-fade-in">
          <h2 className="text-lg font-semibold text-gray-800 mb-6">Generate New Plan</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Days Until Exam
              </label>
              <input
                type="number"
                min="1"
                max="90"
                value={formData.days_available}
                onChange={(e) => handleInputChange('days_available', parseInt(e.target.value) || 1)}
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Study Hours Per Day
              </label>
              <input
                type="number"
                min="1"
                max="12"
                step="0.5"
                value={formData.hours_per_day}
                onChange={(e) => handleInputChange('hours_per_day', parseFloat(e.target.value) || 1)}
                className="input"
              />
            </div>
          </div>

          <div className="p-4 bg-gray-50 rounded-xl mb-6">
            <p className="text-sm text-gray-600">
              <strong>Total Study Time:</strong> {formData.days_available * formData.hours_per_day} hours
              {formData.days_available * formData.hours_per_day < 10 && (
                <span className="text-weak-600 ml-2">⚠ Consider more study time for better coverage</span>
              )}
            </p>
          </div>

          <button
            onClick={handleGeneratePlan}
            disabled={generating}
            className="btn btn-primary w-full md:w-auto"
          >
            {generating ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Generating Plan...
              </span>
            ) : (
              'Generate Revision Plan'
            )}
          </button>
        </div>

        {/* Info Card */}
        <div className="card p-6 animate-fade-in bg-gradient-to-r from-primary-50 to-secondary-50">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span className="text-xl">📋</span>
            How the plan works
          </h3>
          <ul className="space-y-2 text-gray-600">
            <li className="flex items-start gap-2">{"<span>1.</span>"} <strong>Prioritization:</strong> Weak topics with high exam frequency get scheduled first.</li>
            <li className="flex items-start gap-2">{"<span>2.</span>"} <strong>Time allocation:</strong> More hours assigned to topics you struggle with most.</li>
            <li className="flex items-start gap-2">{"<span>3.</span>"} <strong>Subtopic focus:</strong> Each day specifies which subtopics to study.</li>
            <li className="flex items-start gap-2">{"<span>4.</span>"} <strong>Dynamic updates:</strong> Retake quizzes and regenerate to shrink mastered topics.</li>
          </ul>
        </div>
      </div>
    )
  }

  const { daily_schedule, total_days, hours_per_day, total_hours } = plan

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Revision Plan</h1>
          <p className="text-gray-500 mt-1">
            {total_days} days • {hours_per_day} hrs/day • {total_hours} total hours
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={fetchLatestPlan} className="btn btn-secondary">
            ↻ Refresh
          </button>
          <button
            onClick={() => setPlan(null)}
            className="btn btn-secondary"
          >
            New Plan
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Days" value={total_days} icon="📅" color="primary" />
        <StatCard title="Hours/Day" value={hours_per_day} icon="⏰" color="secondary" />
        <StatCard title="Total Hours" value={total_hours} icon="⏱️" color="strong" />
        <StatCard title="Topics Covered" value={new Set(daily_schedule.flatMap(d => d.topics.map(t => t.topic))).size} icon="📚" color="weak" />
      </div>

      {/* Daily Schedule */}
      <div className="card animate-fade-in">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800">Daily Schedule</h2>
        </div>
        <div className="divide-y divide-gray-100">
          {daily_schedule.map((day) => (
            <DayCard
              key={day.day}
              day={day}
              isExpanded={expandedDay === day.day}
              onToggle={() => setExpandedDay(expandedDay === day.day ? null : day.day)}
            />
          ))}
        </div>
      </div>

      {/* Weekly Overview */}
      <div className="card p-6 animate-fade-in">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Weekly Topic Distribution</h3>
        <WeeklyOverview dailySchedule={daily_schedule} />
      </div>

      {/* Tips */}
      <div className="card p-6 animate-fade-in bg-gradient-to-r from-primary-50 to-secondary-50">
        <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <span className="text-xl">💡</span>
          Study Tips
        </h3>
        <ul className="space-y-2 text-gray-600">
          <li className="flex items-start gap-2">{"<span>1.</span>"} <strong>Active Recall:</strong> Don't just re-read — test yourself on each subtopic.</li>
          <li className="flex items-start gap-2">{"<span>2.</span>"} <strong>Spaced Repetition:</strong> Review previous day's topics for 15 mins before starting new ones.</li>
          <li className="flex items-start gap-2">{"<span>3.</span>"} <strong>Practice Questions:</strong> Use the diagnostic quiz after each topic to verify understanding.</li>
          <li className="flex items-start gap-2">{"<span>4.</span>"} <strong>Update Plan:</strong> Retake quizzes weekly and regenerate the plan to reflect improvements.</li>
        </ul>
      </div>
    </div>
  )
}

function StatCard({ title, value, icon, color }) {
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
        </div>
        <div className={`p-3 rounded-xl ${colorClasses[color]}`}>
          <span className="text-2xl">{icon}</span>
        </div>
      </div>
    </div>
  )
}

function DayCard({ day, isExpanded, onToggle }) {
  const totalHours = day.topics.reduce((sum, t) => sum + t.hours, 0)

  return (
    <div className="p-5 hover:bg-gray-50 transition-colors">
      <button onClick={onToggle} className="w-full flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center text-white font-bold text-lg">
            Day {day.day}
          </div>
          <div>
            <h4 className="font-semibold text-gray-800">{day.date}</h4>
            <p className="text-sm text-gray-500 flex items-center gap-3">
              <span>{day.topics.length} topic(s)</span>
              <span>•</span>
              <span>{totalHours.toFixed(1)} hours</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <svg className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-gray-100 animate-fade-in">
          <div className="space-y-3">
            {day.topics.map((topic, index) => (
              <div key={index} className="p-4 bg-gray-50 rounded-xl">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-gray-800">{topic.topic}</span>
                      <span className="px-2 py-0.5 text-xs rounded-full bg-primary-100 text-primary-600">
                        {topic.hours}h
                      </span>
                    </div>
                    {topic.subtopics && topic.subtopics.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {topic.subtopics.map((sub, si) => (
                          <span key={si} className="px-2 py-1 text-xs bg-white border border-gray-200 rounded">
                            {sub}
                          </span>
                        ))}
                      </div>
                    )}
                    {topic.focus && (
                      <p className="text-sm text-gray-500 mt-2">{topic.focus}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function WeeklyOverview({ dailySchedule }) {
  // Group topics by week
  const weeklyData = {}
  dailySchedule.forEach(day => {
    const weekNum = Math.ceil(day.day / 7)
    if (!weeklyData[weekNum]) weeklyData[weekNum] = {}
    day.topics.forEach(topic => {
      weeklyData[weekNum][topic.topic] = (weeklyData[weekNum][topic.topic] || 0) + topic.hours
    })
  })

  if (Object.keys(weeklyData).length <= 1) {
    return (
      <p className="text-gray-500 text-center py-4">
        Plan spans less than a week. Weekly view available for longer schedules.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {Object.entries(weeklyData).map(([week, topics]) => (
        <div key={week} className="p-4 bg-gray-50 rounded-xl">
          <h4 className="font-medium text-gray-800 mb-3">Week {week}</h4>
          <div className="flex flex-wrap gap-2">
            {Object.entries(topics).map(([topic, hours]) => (
              <span key={topic} className="px-3 py-1.5 text-sm bg-white border border-gray-200 rounded-lg">
                {topic} <span className="text-primary-600 font-medium">({hours.toFixed(1)}h)</span>
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}