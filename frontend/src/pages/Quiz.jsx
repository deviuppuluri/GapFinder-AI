import React, { useState, useEffect } from 'react'
import axios from 'axios'

export default function Quiz() {
  const [user] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'))
  const [topics, setTopics] = useState([])
  const [selectedTopic, setSelectedTopic] = useState(null)
  const [quiz, setQuiz] = useState(null)
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [answers, setAnswers] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [evaluation, setEvaluation] = useState(null)
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    fetchTopics()
  }, [])

  const fetchTopics = async () => {
    if (!user) return
    try {
      const res = await axios.get(`/api/topics/${user.id}`)
      setTopics(res.data.topics)
    } catch (err) {
      console.error('Failed to fetch topics:', err)
    }
  }

  const handleGenerateQuiz = async (topic) => {
    if (!user) return

    setGenerating(true)
    setSelectedTopic(topic)
    setQuiz(null)
    setSubmitted(false)
    setEvaluation(null)
    setAnswers({})
    setCurrentQuestion(0)
    setMessage(null)

    try {
      const res = await axios.post(`/api/quiz/${user.id}/${topic.id}`)
      if (res.data.success) {
        setQuiz(res.data.quiz)
        setMessage({ type: 'success', text: 'Quiz generated! Answer the questions below.' })
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.detail || 'Failed to generate quiz.' })
    } finally {
      setGenerating(false)
    }
  }

  const handleAnswer = (questionIndex, answer) => {
    setAnswers(prev => ({ ...prev, [questionIndex]: answer }))
  }

  const handleSubmit = async () => {
    if (!user || !quiz || !selectedTopic) return

    setLoading(true)
    setMessage(null)

    try {
      const res = await axios.post(`/api/quiz/${user.id}/${selectedTopic.id}`, {
        answers: { answer: answers[currentQuestion] }
      })

      if (res.data.success) {
        setEvaluation(res.data.evaluation)
        setSubmitted(true)
        setMessage({ type: 'success', text: 'Answer submitted!' })
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.detail || 'Failed to submit answer.' })
    } finally {
      setLoading(false)
    }
  }

  const handleNextQuestion = () => {
    if (currentQuestion < (quiz?.questions?.length || 0) - 1) {
      setCurrentQuestion(prev => prev + 1)
      setSubmitted(false)
      setEvaluation(null)
    }
  }

  const handlePrevQuestion = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(prev => prev - 1)
      setSubmitted(false)
      setEvaluation(null)
    }
  }

  const handleNewQuiz = () => {
    setSelectedTopic(null)
    setQuiz(null)
    setAnswers({})
    setCurrentQuestion(0)
    setSubmitted(false)
    setEvaluation(null)
    setMessage(null)
  }

  if (!quiz) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Diagnostic Quiz</h1>
          <p className="text-gray-500 mt-1">
            Select a topic to generate a diagnostic quiz grounded in your study materials.
          </p>
        </div>

        {message && (
          <div className={`p-4 rounded-lg ${message.type === 'success' ? 'bg-strong-100 text-strong-700' : 'bg-weak-100 text-weak-700'}`}>
            {message.text}
          </div>
        )}

        <div className="card animate-fade-in">
          <div className="p-6 border-b border-gray-100">
            <h2 className="text-lg font-semibold text-gray-800">Choose a Topic</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {topics.length === 0 ? (
              <div className="p-12 text-center text-gray-400">
                <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p>No topics available</p>
                <p className="text-sm mt-1">Upload your syllabus first to create the topic map</p>
              </div>
            ) : (
              topics.map((topic) => (
                <button
                  key={topic.id}
                  onClick={() => handleGenerateQuiz(topic)}
                  disabled={generating}
                  className="w-full p-6 text-left hover:bg-gray-50 transition-colors flex items-center justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-xl ${topic.status === 'Weak' ? 'bg-weak-100' : topic.status === 'Medium' ? 'bg-medium-100' : topic.status === 'Strong' ? 'bg-strong-100' : 'bg-gray-100'}`}>
                      <span className="text-2xl">
                        {topic.status === 'Weak' ? '🔴' : topic.status === 'Medium' ? '🟡' : topic.status === 'Strong' ? '🟢' : '⚪'}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-800">{topic.name}</p>
                      <p className="text-sm text-gray-500 flex items-center gap-2">
                        <span className={`badge badge-${topic.status === 'Weak' ? 'weak' : topic.status === 'Medium' ? 'medium' : topic.status === 'Strong' ? 'strong' : 'unattempted'}`}>
                          {topic.status}
                        </span>
                        {topic.quiz_attempts_count > 0 && (
                          <>
                            <span>•</span>
                            <span>{topic.accuracy}% accuracy ({topic.correct_answers}/{topic.quiz_attempts_count})</span>
                          </>
                        )}
                        <span>•</span>
                        <span>Exam frequency: {topic.exam_frequency}</span>
                      </p>
                    </div>
                  </div>
                  {generating && selectedTopic?.id === topic.id ? (
                    <span className="flex items-center gap-2 text-primary-500">
                      <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Generating...
                    </span>
                  ) : (
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    )
  }

  const question = quiz.questions[currentQuestion]
  const totalQuestions = quiz.questions.length
  const progress = ((currentQuestion + 1) / totalQuestions) * 100

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Diagnostic Quiz</h1>
          <p className="text-gray-500 mt-1">{selectedTopic.name} • Question {currentQuestion + 1} of {totalQuestions}</p>
        </div>
        <button onClick={handleNewQuiz} className="btn btn-secondary">
          ← New Quiz
        </button>
      </div>

      {/* Progress Bar */}
      <div className="card p-4 animate-fade-in">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-600">Progress</span>
          <span className="text-sm text-gray-500">{Math.round(progress)}%</span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex justify-between mt-2 text-xs text-gray-400">
          {quiz.questions.map((_, i) => (
            <div key={i} className={`w-8 text-center ${i === currentQuestion ? 'font-bold text-primary-500' : ''}`}>
              {i + 1}
            </div>
          ))}
        </div>
      </div>

      {/* Question */}
      <div className="card p-6 animate-fade-in">
        {/* Source Citation */}
        {question.citation && (
          <div className="mb-4 p-3 bg-primary-50 border border-primary-100 rounded-lg flex items-center gap-2">
            <svg className="w-5 h-5 text-primary-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            <span className="text-sm text-primary-700 font-medium">Source: {question.citation}</span>
          </div>
        )}

        <h3 className="text-xl font-semibold text-gray-800 mb-6">{question.question}</h3>

        {quiz.quiz_type === 'mcq' && question.options && (
          <div className="space-y-3" role="radiogroup" aria-label="Answer options">
            {question.options.map((option, index) => {
              const letter = String.fromCharCode(65 + index)
              const isSelected = answers[currentQuestion] === letter
              const isCorrect = letter === question.correct_answer
              const showResult = submitted && (isSelected || (isCorrect && !isSelected))

              let bgClass = 'bg-white border-gray-200'
              let borderClass = 'border-2'
              let textClass = 'text-gray-800'

              if (showResult) {
                if (isCorrect) {
                  bgClass = 'bg-strong-50 border-strong-300'
                  textClass = 'text-strong-700'
                } else if (isSelected) {
                  bgClass = 'bg-weak-50 border-weak-300'
                  textClass = 'text-weak-700'
                } else {
                  bgClass = 'bg-strong-50 border-strong-300'
                  textClass = 'text-strong-700'
                }
              } else if (isSelected) {
                bgClass = 'bg-primary-50 border-primary-300'
                textClass = 'text-primary-700'
              }

              return (
                <button
                  key={letter}
                  onClick={() => !submitted && handleAnswer(currentQuestion, letter)}
                  disabled={submitted}
                  className={`w-full p-4 rounded-xl border ${borderClass} ${bgClass} text-left transition-all ${!submitted ? 'hover:border-primary-300 hover:bg-primary-50' : ''}`}
                  style={{ cursor: submitted ? 'not-allowed' : 'pointer' }}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center font-semibold ${isSelected ? 'border-primary-500 bg-primary-500 text-white' : 'border-gray-300 text-gray-400'}`}>
                      {letter}
                    </div>
                    <span className={`font-medium ${textClass}`}>{option}</span>
                    {showResult && isCorrect && (
                      <svg className="w-5 h-5 text-strong-500 ml-auto" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    )}
                    {showResult && isSelected && !isCorrect && (
                      <svg className="w-5 h-5 text-weak-500 ml-auto" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        )}

        {/* Short Answer */}
        {quiz.quiz_type === 'short_answer' && (
          <div>
            <textarea
              value={answers[currentQuestion] || ''}
              onChange={(e) => handleAnswer(currentQuestion, e.target.value)}
              disabled={submitted}
              rows={4}
              className="input"
              placeholder="Type your answer here..."
            />
          </div>
        )}

        {/* Explanation */}
        {submitted && evaluation && (
          <div className={`mt-6 p-4 rounded-xl ${evaluation.is_correct ? 'bg-strong-50 border-strong-200' : 'bg-weak-50 border-weak-200'}`}>
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${evaluation.is_correct ? 'bg-strong-100 text-strong-600' : 'bg-weak-100 text-weak-600'}`}>
                {evaluation.is_correct ? (
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                )}
              </div>
              <div className="flex-1">
                <p className={`font-semibold ${evaluation.is_correct ? 'text-strong-700' : 'text-weak-700'}`}>
                  {evaluation.is_correct ? 'Correct!' : 'Incorrect'}
                </p>
                <p className="text-gray-600 mt-1">{evaluation.explanation}</p>
                {evaluation.citation && (
                  <p className="text-sm text-primary-600 mt-2 font-medium">Source: {evaluation.citation}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="flex justify-between mt-6 pt-4 border-t border-gray-100">
          <button
            onClick={handlePrevQuestion}
            disabled={currentQuestion === 0}
            className="btn btn-secondary disabled:opacity-50"
          >
            ← Previous
          </button>
          <div className="flex gap-3">
            {!submitted && (
              <button
                onClick={handleSubmit}
                disabled={!answers[currentQuestion] || loading}
                className="btn btn-primary"
              >
                {loading ? 'Submitting...' : 'Submit Answer'}
              </button>
            )}
            {submitted && currentQuestion < totalQuestions - 1 && (
              <button
                onClick={handleNextQuestion}
                className="btn btn-primary"
              >
                Next Question →
              </button>
            )}
            {submitted && currentQuestion === totalQuestions - 1 && (
              <button
                onClick={handleNewQuiz}
                className="btn btn-secondary"
              >
                Finish Quiz
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quiz Info */}
      <div className="card p-4 animate-fade-in bg-gray-50">
        <p className="text-sm text-gray-600">
          <strong>How this works:</strong> Questions are generated from your uploaded study materials using RAG (Retrieval-Augmented Generation).
          Each question cites its exact source. The AI evaluates your answer using only the retrieved context — no outside knowledge.
        </p>
      </div>
    </div>
  )
}